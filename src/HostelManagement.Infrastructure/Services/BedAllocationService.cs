using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using HostelManagement.Application.Common.Interfaces;
using HostelManagement.Domain.Entities;
using HostelManagement.Domain.Enums;
using HostelManagement.Infrastructure.Identity;
using HostelManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace HostelManagement.Infrastructure.Services;

public class BedAllocationService : IBedAllocationService
{
    private readonly ApplicationDbContext _dbContext;
    private readonly UserManager<ApplicationUser> _userManager;

    public BedAllocationService(ApplicationDbContext dbContext, UserManager<ApplicationUser> userManager)
    {
        _dbContext = dbContext;
        _userManager = userManager;
    }

    private async Task<Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction?> BeginTransactionIfSupportedAsync()
    {
        if (_dbContext.Database.ProviderName == "Microsoft.EntityFrameworkCore.InMemory")
            return null;
        return await _dbContext.Database.BeginTransactionAsync();
    }

    public async Task<RoomAssignmentDto> AssignBedAsync(AssignBedRequestDto request, Guid assignedByUserId)
    {
        using var transaction = await BeginTransactionIfSupportedAsync();

        try
        {
            var bed = await _dbContext.Beds
                .Include(b => b.Room)
                    .ThenInclude(r => r.Floor)
                        .ThenInclude(f => f.Building)
                .FirstOrDefaultAsync(b => b.Id == request.BedId);
            if (bed == null)
                throw new KeyNotFoundException("Bed not found.");

            if (bed.Status != BedStatus.AVAILABLE)
                throw new InvalidOperationException($"Bed {bed.BedCode} is currently {bed.Status} and cannot be assigned.");

            if (bed.CurrentStudentId != null)
                throw new InvalidOperationException($"Bed {bed.BedCode} is already occupied by another student.");

            var additionalBedIds = (request.AdditionalBedIds ?? new List<Guid>())
                .Where(id => id != Guid.Empty && id != bed.Id)
                .Distinct()
                .ToList();
            var additionalBeds = new List<Bed>();
            if (additionalBedIds.Count > 0)
            {
                additionalBeds = await _dbContext.Beds
                    .Where(b => additionalBedIds.Contains(b.Id))
                    .ToListAsync();
                if (additionalBeds.Count != additionalBedIds.Count)
                    throw new KeyNotFoundException("One or more additional beds were not found.");
                foreach (var addBed in additionalBeds)
                {
                    if (addBed.RoomId != bed.RoomId)
                        throw new InvalidOperationException($"Additional bed {addBed.BedCode} must belong to the same room.");
                    if (addBed.Status != BedStatus.AVAILABLE || addBed.CurrentStudentId != null)
                        throw new InvalidOperationException($"Bed {addBed.BedCode} is already occupied or unavailable.");
                }
            }

            Student? student = null;
            if (request.StudentId.HasValue && request.StudentId.Value != Guid.Empty)
            {
                student = await _dbContext.Students
                    .Include(s => s.AssignedBed)
                    .FirstOrDefaultAsync(s => s.Id == request.StudentId.Value);

                if (student == null)
                    throw new KeyNotFoundException("Student not found.");

                if (string.IsNullOrWhiteSpace(student.RollNumber) || !student.RollNumber.StartsWith("GV", StringComparison.OrdinalIgnoreCase))
                {
                    student.RollNumber = await GenerateUniqueGvIdAsync(bed);
                }
            }
            else
            {
                if (string.IsNullOrWhiteSpace(request.StudentName))
                    throw new ArgumentException("Student name or an existing StudentId is required.");

                var gvId = await GenerateUniqueGvIdAsync(bed);
                var nameParts = request.StudentName.Trim().Split(' ', 2, StringSplitOptions.RemoveEmptyEntries);
                var firstName = nameParts.Length > 0 ? nameParts[0] : request.StudentName.Trim();
                var lastName = nameParts.Length > 1 ? nameParts[1] : "";
                var email = string.IsNullOrWhiteSpace(request.StudentEmail)
                    ? $"{gvId.ToLowerInvariant()}@greenview.com"
                    : request.StudentEmail.Trim();

                var randomPassword = GenerateRandomStudentPassword();
                var newUser = new ApplicationUser
                {
                    UserName = email,
                    Email = email,
                    FirstName = firstName,
                    LastName = lastName,
                    UserRole = UserRole.STUDENT,
                    IsActive = false,
                    CreatedAt = DateTime.UtcNow
                };

                var createResult = await _userManager.CreateAsync(newUser, randomPassword);
                if (!createResult.Succeeded)
                {
                    var errors = string.Join(", ", createResult.Errors.Select(e => e.Description));
                    throw new InvalidOperationException($"Failed to create student user: {errors}");
                }
                await _userManager.AddToRoleAsync(newUser, "STUDENT");

                student = new Student
                {
                    UserId = newUser.Id,
                    RollNumber = gvId,
                    EmergencyContactName = request.FatherName ?? request.MotherName ?? string.Empty,
                    EmergencyContactPhone = request.StudentPhone ?? string.Empty,
                    GuardianPhone = request.FatherPhone ?? request.MotherPhone ?? string.Empty,
                    BloodGroup = request.BloodGroup ?? string.Empty,
                    DateOfBirth = request.DateOfBirth,
                    FatherName = request.FatherName ?? string.Empty,
                    FatherPhone = request.FatherPhone ?? string.Empty,
                    MotherName = request.MotherName ?? string.Empty,
                    MotherPhone = request.MotherPhone ?? string.Empty,
                    PhotoUrl = request.PhotoUrl,
                    Course = request.Course ?? string.Empty,
                    AdmissionDate = DateTime.UtcNow,
                    Status = StudentStatus.ACTIVE,
                    PortalPassword = randomPassword,
                    PortalRequestStatus = "NONE"
                };
                _dbContext.Students.Add(student);
            }

            if (student.AssignedBedId != null)
                throw new InvalidOperationException($"Student is already assigned to bed code {student.AssignedBed?.BedCode}. Use Transfer endpoint instead.");

            // Mutate state inside transaction
            bed.Status = BedStatus.OCCUPIED;
            bed.CurrentStudentId = student.Id;
            foreach (var addBed in additionalBeds)
            {
                addBed.Status = BedStatus.OCCUPIED;
                addBed.CurrentStudentId = student.Id;
            }

            student.AssignedBedId = bed.Id;
            student.Status = StudentStatus.ACTIVE;

            var (sessionLabel, contractStart, contractEnd) = GetSessionDates(DateTime.UtcNow);
            var contractType = (request.ContractType ?? "TEN_MONTH").Trim().ToUpperInvariant();
            if (contractType == "MONTHLY")
            {
                var start = DateTime.UtcNow.Date;
                sessionLabel = "Monthly Contract (1 Month)";
                contractStart = start;
                contractEnd = start.AddMonths(1);
            }
            else if (contractType == "CUSTOM")
            {
                var months = Math.Clamp(request.ContractMonths ?? 1, 1, 36);
                var start = DateTime.UtcNow.Date;
                sessionLabel = $"Custom Contract ({months} Month{(months > 1 ? "s" : "")})";
                contractStart = start;
                contractEnd = start.AddMonths(months);
            }
            var assignment = new RoomAssignment
            {
                BedId = bed.Id,
                StudentId = student.Id,
                AssignedDate = DateTime.UtcNow,
                MonthlyRentAmount = request.MonthlyRentAmount,
                AssignmentType = AssignmentType.INITIAL,
                Remarks = request.Remarks ?? "Initial bed allocation",
                SessionLabel = sessionLabel,
                ContractStartDate = contractStart,
                ContractEndDate = contractEnd,
                AssignedByUserId = assignedByUserId,
                CreatedAt = DateTime.UtcNow
            };

            _dbContext.RoomAssignments.Add(assignment);

            // Ensure an initial pending invoice exists so payment can be collected immediately
            var now = DateTime.UtcNow;
            var existingInvoice = await _dbContext.RentInvoices.AnyAsync(i =>
                i.StudentId == student.Id && i.BillingMonth == now.Month && i.BillingYear == now.Year);
            if (!existingInvoice && request.MonthlyRentAmount > 0)
            {
                _dbContext.RentInvoices.Add(new RentInvoice
                {
                    StudentId = student.Id,
                    BedId = bed.Id,
                    BillingMonth = now.Month,
                    BillingYear = now.Year,
                    TotalAmount = request.MonthlyRentAmount,
                    PaidAmount = 0m,
                    DueDate = now.AddDays(5),
                    Status = InvoiceStatus.PENDING,
                    InvoiceNumber = $"INV-{now.Year}{now.Month:D2}-{student.RollNumber}-{Guid.NewGuid().ToString()[..4].ToUpper()}",
                    CreatedAt = now
                });
            }

            // Optimistic concurrency check will throw DbUpdateConcurrencyException if bed was mutated concurrently
            await _dbContext.SaveChangesAsync();
            if (transaction != null) await transaction.CommitAsync();

            var user = await _userManager.FindByIdAsync(student.UserId.ToString());
            var studentName = user != null ? $"{user.FirstName} {user.LastName}" : student.RollNumber;

            var assignedBedCodeDisplay = additionalBeds.Count > 0
                ? $"{bed.BedCode} (Whole Room: {bed.BedNumber} + {string.Join(", ", additionalBeds.Select(ab => ab.BedNumber))})"
                : bed.BedCode;

            return new RoomAssignmentDto(
                assignment.Id,
                bed.Id,
                assignedBedCodeDisplay,
                student.Id,
                studentName,
                assignment.AssignedDate,
                assignment.VacatedDate,
                assignment.MonthlyRentAmount,
                assignment.AssignmentType.ToString(),
                assignment.Remarks,
                student.RollNumber
            );
        }
        catch (DbUpdateConcurrencyException)
        {
            if (transaction != null) await transaction.RollbackAsync();
            throw new InvalidOperationException("Concurrency conflict: The selected bed was modified or assigned by another supervisor simultaneously.");
        }
        catch
        {
            if (transaction != null) await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<RoomAssignmentDto> TransferBedAsync(TransferBedRequestDto request, Guid processedByUserId)
    {
        using var transaction = await BeginTransactionIfSupportedAsync();

        try
        {
            var student = await _dbContext.Students
                .Include(s => s.AssignedBed)
                .FirstOrDefaultAsync(s => s.Id == request.StudentId);

            if (student == null)
                throw new KeyNotFoundException("Student not found.");

            var currentBed = await _dbContext.Beds.FirstOrDefaultAsync(b => b.Id == student.AssignedBedId);
            var targetBed = await _dbContext.Beds
                .Include(b => b.Room)
                    .ThenInclude(r => r.Floor)
                        .ThenInclude(f => f.Building)
                .FirstOrDefaultAsync(b => b.Id == request.NewBedId);

            if (targetBed == null)
                throw new KeyNotFoundException("Target bed not found.");

            if (targetBed.Status != BedStatus.AVAILABLE || targetBed.CurrentStudentId != null)
                throw new InvalidOperationException($"Target bed {targetBed.BedCode} is not available.");

            RoomAssignment? previousAssignment = null;
            // Vacate old bed(s) if exists (supports whole-room multi-bed assignments)
            var previousBeds = await _dbContext.Beds
                .Where(b => b.CurrentStudentId == student.Id || (currentBed != null && b.Id == currentBed.Id))
                .ToListAsync();
            foreach (var oldBed in previousBeds)
            {
                oldBed.Status = BedStatus.AVAILABLE;
                oldBed.CurrentStudentId = null;
            }
            if (currentBed != null)
            {
                previousAssignment = await _dbContext.RoomAssignments
                    .Where(a => a.StudentId == student.Id && a.BedId == currentBed.Id && a.VacatedDate == null)
                    .FirstOrDefaultAsync();

                if (previousAssignment != null)
                {
                    previousAssignment.VacatedDate = DateTime.UtcNow;
                }
            }

            // Occupy target bed
            targetBed.Status = BedStatus.OCCUPIED;
            targetBed.CurrentStudentId = student.Id;
            student.AssignedBedId = targetBed.Id;

            if (request.UpdateStudentCode)
            {
                student.RollNumber = await GenerateUniqueGvIdAsync(targetBed);
            }

            // Preserve contract cycle & apply optional upgrade/downgrade fee adjustment
            var (defSession, defStart, defEnd) = GetSessionDates(DateTime.UtcNow);
            decimal baseContractRent = previousAssignment != null && previousAssignment.MonthlyRentAmount > 0
                ? previousAssignment.MonthlyRentAmount
                : (targetBed.Room?.MonthlyRent ?? 180000m);
            decimal newContractFee = Math.Max(0m, baseContractRent + request.FeeAdjustment);

            if (request.FeeAdjustment > 0)
            {
                var now = DateTime.UtcNow;
                _dbContext.RentInvoices.Add(new RentInvoice
                {
                    StudentId = student.Id,
                    BedId = targetBed.Id,
                    BillingMonth = now.Month,
                    BillingYear = now.Year,
                    TotalAmount = request.FeeAdjustment,
                    PaidAmount = 0m,
                    DueDate = now.AddDays(5),
                    Status = InvoiceStatus.PENDING,
                    InvoiceNumber = $"INV-ADJ-{now:yyyyMM}-{student.RollNumber}-{Guid.NewGuid().ToString()[..4].ToUpper()}",
                    CreatedAt = now
                });
            }

            var newAssignment = new RoomAssignment
            {
                BedId = targetBed.Id,
                StudentId = student.Id,
                AssignedDate = DateTime.UtcNow,
                MonthlyRentAmount = newContractFee,
                AssignmentType = AssignmentType.TRANSFER,
                Remarks = request.Remarks,
                SessionLabel = previousAssignment?.SessionLabel ?? defSession,
                ContractStartDate = previousAssignment?.ContractStartDate ?? defStart,
                ContractEndDate = previousAssignment?.ContractEndDate ?? defEnd,
                AssignedByUserId = processedByUserId,
                CreatedAt = DateTime.UtcNow
            };

            _dbContext.RoomAssignments.Add(newAssignment);
            await _dbContext.SaveChangesAsync();
            if (transaction != null) await transaction.CommitAsync();

            var user = await _userManager.FindByIdAsync(student.UserId.ToString());
            var studentName = user != null ? $"{user.FirstName} {user.LastName}" : student.RollNumber;

            return new RoomAssignmentDto(
                newAssignment.Id,
                targetBed.Id,
                targetBed.BedCode,
                student.Id,
                studentName,
                newAssignment.AssignedDate,
                newAssignment.VacatedDate,
                newAssignment.MonthlyRentAmount,
                newAssignment.AssignmentType.ToString(),
                newAssignment.Remarks,
                student.RollNumber
            );
        }
        catch
        {
            if (transaction != null) await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task VacateBedAsync(VacateBedRequestDto request, Guid processedByUserId)
    {
        using var transaction = await BeginTransactionIfSupportedAsync();

        try
        {
            var student = await _dbContext.Students
                .Include(s => s.AssignedBed)
                .FirstOrDefaultAsync(s => s.Id == request.StudentId);

            if (student == null)
                throw new KeyNotFoundException("Student not found.");

            if (student.AssignedBedId == null)
                throw new InvalidOperationException("Student has no active bed assignment.");

            var occupiedBeds = await _dbContext.Beds
                .Where(b => b.CurrentStudentId == student.Id || b.Id == student.AssignedBedId)
                .ToListAsync();
            foreach (var occupiedBed in occupiedBeds)
            {
                occupiedBed.Status = BedStatus.AVAILABLE;
                occupiedBed.CurrentStudentId = null;
            }

            student.AssignedBedId = null;
            student.Status = StudentStatus.VACATED;

            var activeAssignment = await _dbContext.RoomAssignments
                .Where(a => a.StudentId == student.Id && a.VacatedDate == null)
                .FirstOrDefaultAsync();

            if (activeAssignment != null)
            {
                activeAssignment.VacatedDate = DateTime.UtcNow;
                activeAssignment.Remarks += $" | Vacated: {request.Remarks}";
            }

            // Deactivate portal access when leaving Green View
            var user = await _userManager.FindByIdAsync(student.UserId.ToString());
            if (user != null)
            {
                user.IsActive = false;
                await _userManager.UpdateAsync(user);
            }

            await _dbContext.SaveChangesAsync();
            if (transaction != null) await transaction.CommitAsync();
        }
        catch
        {
            if (transaction != null) await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<List<RoomAssignmentDto>> GetStudentAssignmentHistoryAsync(Guid studentId)
    {
        var assignments = await _dbContext.RoomAssignments
            .Include(a => a.Bed)
            .Include(a => a.Student)
            .Where(a => a.StudentId == studentId)
            .OrderByDescending(a => a.AssignedDate)
            .ToListAsync();

        var student = await _dbContext.Students.FirstOrDefaultAsync(s => s.Id == studentId);
        var user = student != null ? await _userManager.FindByIdAsync(student.UserId.ToString()) : null;
        var studentName = user != null ? $"{user.FirstName} {user.LastName}" : student?.RollNumber ?? "Student";

        return assignments.Select(a => new RoomAssignmentDto(
            a.Id,
            a.BedId,
            a.Bed.BedCode,
            a.StudentId,
            studentName,
            a.AssignedDate,
            a.VacatedDate,
            a.MonthlyRentAmount,
            a.AssignmentType.ToString(),
            a.Remarks,
            student?.RollNumber
        )).ToList();
    }

    public async Task<List<StudentSummaryDto>> GetStudentsAsync()
    {
        var students = await _dbContext.Students
            .Include(s => s.AssignedBed)
            .OrderBy(s => s.RollNumber)
            .ToListAsync();

        var result = new List<StudentSummaryDto>();
        foreach (var s in students)
        {
            var user = await _userManager.FindByIdAsync(s.UserId.ToString());
            var fullName = user != null ? $"{user.FirstName} {user.LastName}".Trim() : s.RollNumber;
            var email = user?.Email ?? string.Empty;
            result.Add(new StudentSummaryDto(
                s.Id,
                s.RollNumber,
                fullName,
                email,
                s.AssignedBedId,
                s.AssignedBed?.BedCode,
                s.EmergencyContactPhone,
                s.DateOfBirth,
                s.BloodGroup,
                s.FatherName,
                s.FatherPhone,
                s.MotherName,
                s.MotherPhone,
                s.PhotoUrl
            ));
        }

        return result;
    }

    public async Task<StudentSummaryDto> UpdateStudentPhotoAsync(Guid studentId, UpdateStudentPhotoDto dto)
    {
        var s = await _dbContext.Students
            .Include(x => x.AssignedBed)
            .FirstOrDefaultAsync(x => x.Id == studentId);

        if (s == null)
            throw new KeyNotFoundException("Student not found.");

        s.PhotoUrl = dto.RemovePhoto ? null : (string.IsNullOrWhiteSpace(dto.PhotoUrl) ? null : dto.PhotoUrl.Trim());
        await _dbContext.SaveChangesAsync();

        var user = await _userManager.FindByIdAsync(s.UserId.ToString());
        var fullName = user != null ? $"{user.FirstName} {user.LastName}".Trim() : s.RollNumber;
        var email = user?.Email ?? string.Empty;

        return new StudentSummaryDto(
            s.Id,
            s.RollNumber,
            fullName,
            email,
            s.AssignedBedId,
            s.AssignedBed?.BedCode,
            s.EmergencyContactPhone,
            s.DateOfBirth,
            s.BloodGroup,
            s.FatherName,
            s.FatherPhone,
            s.MotherName,
            s.MotherPhone,
            s.PhotoUrl
        );
    }

    public async Task<StudentSummaryDto> UpdateStudentDetailsAsync(Guid studentId, UpdateStudentDetailsDto dto)
    {
        var s = await _dbContext.Students
            .Include(x => x.AssignedBed)
            .FirstOrDefaultAsync(x => x.Id == studentId);

        if (s == null)
            throw new KeyNotFoundException("Student not found.");

        var user = await _userManager.FindByIdAsync(s.UserId.ToString());
        if (user == null)
            throw new KeyNotFoundException("Student user account not found.");

        if (!string.IsNullOrWhiteSpace(dto.FullName))
        {
            var parts = dto.FullName.Trim().Split(' ', 2, StringSplitOptions.RemoveEmptyEntries);
            user.FirstName = parts.Length > 0 ? parts[0] : dto.FullName.Trim();
            user.LastName = parts.Length > 1 ? parts[1] : "";
        }

        if (!string.IsNullOrWhiteSpace(dto.Email))
        {
            var trimmedEmail = dto.Email.Trim();
            if (!string.Equals(user.Email, trimmedEmail, StringComparison.OrdinalIgnoreCase))
            {
                var existing = await _userManager.FindByEmailAsync(trimmedEmail);
                if (existing != null && existing.Id != user.Id)
                    throw new InvalidOperationException("Another account already uses that email.");

                user.Email = trimmedEmail;
                user.UserName = trimmedEmail;
                user.NormalizedEmail = trimmedEmail.ToUpperInvariant();
                user.NormalizedUserName = trimmedEmail.ToUpperInvariant();
            }
        }

        if (!string.IsNullOrWhiteSpace(dto.StudentCode))
        {
            var trimmedCode = dto.StudentCode.Trim().ToUpperInvariant();
            var codeUsed = await _dbContext.Students.AnyAsync(x => x.Id != s.Id && x.RollNumber == trimmedCode);
            if (codeUsed)
                throw new InvalidOperationException("Another student already uses that GV Student ID.");
            s.RollNumber = trimmedCode;
        }

        s.EmergencyContactPhone = dto.Phone?.Trim() ?? string.Empty;
        s.DateOfBirth = dto.DateOfBirth;
        s.BloodGroup = dto.BloodGroup?.Trim() ?? string.Empty;
        s.FatherName = dto.FatherName?.Trim() ?? string.Empty;
        s.FatherPhone = dto.FatherPhone?.Trim() ?? string.Empty;
        s.MotherName = dto.MotherName?.Trim() ?? string.Empty;
        s.MotherPhone = dto.MotherPhone?.Trim() ?? string.Empty;
        s.EmergencyContactName = !string.IsNullOrWhiteSpace(s.FatherName) ? s.FatherName : s.MotherName;
        s.GuardianPhone = !string.IsNullOrWhiteSpace(s.FatherPhone) ? s.FatherPhone : s.MotherPhone;

        await _userManager.UpdateAsync(user);
        await _dbContext.SaveChangesAsync();

        var fullName = $"{user.FirstName} {user.LastName}".Trim();
        return new StudentSummaryDto(
            s.Id,
            s.RollNumber,
            fullName,
            user.Email ?? string.Empty,
            s.AssignedBedId,
            s.AssignedBed?.BedCode,
            s.EmergencyContactPhone,
            s.DateOfBirth,
            s.BloodGroup,
            s.FatherName,
            s.FatherPhone,
            s.MotherName,
            s.MotherPhone,
            s.PhotoUrl
        );
    }

    private static (string SessionLabel, DateTime Start, DateTime End) GetSessionDates(DateTime reference)
    {
        int startYear = reference.Month >= 6 ? reference.Year : reference.Year - 1;
        int endYear = startYear + 1;
        return (
            $"{startYear}-{endYear}",
            new DateTime(startYear, 8, 1, 0, 0, 0, DateTimeKind.Utc),
            new DateTime(endYear, 5, 31, 23, 59, 59, DateTimeKind.Utc)
        );
    }

    private static (DateTime Start, DateTime End) ParseSessionDates(string sessionLabel)
    {
        var parts = (sessionLabel ?? "").Split('-', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 2 && int.TryParse(parts[0], out int sy) && int.TryParse(parts[1], out int ey))
        {
            return (
                new DateTime(sy, 8, 1, 0, 0, 0, DateTimeKind.Utc),
                new DateTime(ey, 5, 31, 23, 59, 59, DateTimeKind.Utc)
            );
        }
        var def = GetSessionDates(DateTime.UtcNow);
        return (def.Start, def.End);
    }

    public async Task<List<ContractCycleDto>> GetContractCyclesAsync(string? sessionLabel = null)
    {
        var activeAssignments = await _dbContext.RoomAssignments
            .Include(a => a.Bed)
                .ThenInclude(b => b.Room)
                    .ThenInclude(r => r.Floor)
                        .ThenInclude(f => f.Building)
            .Include(a => a.Student)
                .ThenInclude(s => s.Invoices)
            .Where(a => a.VacatedDate == null && a.Student.AssignedBedId != null)
            .OrderBy(a => a.ContractEndDate)
            .ToListAsync();

        if (!string.IsNullOrWhiteSpace(sessionLabel))
        {
            activeAssignments = activeAssignments
                .Where(a => string.Equals(a.SessionLabel, sessionLabel.Trim(), StringComparison.OrdinalIgnoreCase))
                .ToList();
        }

        var now = DateTime.UtcNow;
        var result = new List<ContractCycleDto>();

        foreach (var a in activeAssignments)
        {
            var user = await _userManager.FindByIdAsync(a.Student.UserId.ToString());
            var studentName = user != null ? $"{user.FirstName} {user.LastName}".Trim() : a.Student.RollNumber;
            var totalBilled = a.Student.Invoices.Sum(i => i.TotalAmount);
            var totalPaid = a.Student.Invoices.Sum(i => i.PaidAmount);
            var remainingDue = Math.Max(0m, totalBilled - totalPaid);
            int daysRemaining = (int)Math.Ceiling((a.ContractEndDate - now).TotalDays);
            string status = daysRemaining < 0
                ? "EXPIRED"
                : daysRemaining <= 45
                ? "EXPIRING_SOON"
                : "ACTIVE";

            result.Add(new ContractCycleDto(
                a.Id,
                a.StudentId,
                studentName,
                a.Student.RollNumber,
                a.Bed.BedCode,
                a.Bed.Room?.Floor?.Building?.Name ?? "",
                string.IsNullOrWhiteSpace(a.SessionLabel) ? "2026-2027" : a.SessionLabel,
                a.ContractStartDate,
                a.ContractEndDate,
                daysRemaining,
                a.MonthlyRentAmount,
                totalPaid,
                remainingDue,
                status
            ));
        }

        return result;
    }

    public async Task<RoomAssignmentDto> RenewContractAsync(RenewContractRequestDto request, Guid processedByUserId)
    {
        if (request.BookingDepositAmount < 10000m)
            throw new InvalidOperationException("Minimum ₹10,000 booking deposit must be paid to reserve and confirm the bed for the next session.");

        if (request.ContractFee > 0 && request.BookingDepositAmount > request.ContractFee)
            throw new InvalidOperationException($"Booking deposit cannot exceed the contract fee (₹{request.ContractFee:N0}).");

        using var transaction = await BeginTransactionIfSupportedAsync();

        try
        {
            var student = await _dbContext.Students
                .Include(s => s.AssignedBed)
                .FirstOrDefaultAsync(s => s.Id == request.StudentId);

            if (student == null)
                throw new KeyNotFoundException("Student not found.");

            var targetBedId = request.NewBedId.HasValue && request.NewBedId.Value != Guid.Empty
                ? request.NewBedId.Value
                : student.AssignedBedId ?? throw new InvalidOperationException("Student has no current bed and no new bed was selected.");

            var currentBed = student.AssignedBedId.HasValue
                ? await _dbContext.Beds.FirstOrDefaultAsync(b => b.Id == student.AssignedBedId.Value)
                : null;

            var targetBed = await _dbContext.Beds
                .Include(b => b.Room)
                    .ThenInclude(r => r.Floor)
                        .ThenInclude(f => f.Building)
                .FirstOrDefaultAsync(b => b.Id == targetBedId);

            if (targetBed == null)
                throw new KeyNotFoundException("Target bed not found.");

            bool shiftingBed = currentBed == null || currentBed.Id != targetBed.Id;
            if (shiftingBed && (targetBed.Status != BedStatus.AVAILABLE || targetBed.CurrentStudentId != null))
                throw new InvalidOperationException($"Target bed {targetBed.BedCode} is not available.");

            var activeAssignment = await _dbContext.RoomAssignments
                .Where(a => a.StudentId == student.Id && a.VacatedDate == null)
                .FirstOrDefaultAsync();
            if (activeAssignment != null)
            {
                activeAssignment.VacatedDate = DateTime.UtcNow;
                activeAssignment.Remarks += $" | Renewed to {request.SessionLabel}";
            }

            if (shiftingBed)
            {
                if (currentBed != null)
                {
                    currentBed.Status = BedStatus.AVAILABLE;
                    currentBed.CurrentStudentId = null;
                }
                targetBed.Status = BedStatus.OCCUPIED;
                targetBed.CurrentStudentId = student.Id;
                student.AssignedBedId = targetBed.Id;
                student.RollNumber = await GenerateUniqueGvIdAsync(targetBed);
            }

            var now = DateTime.UtcNow;
            var receiptNumber = $"REC-{now:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}";
            Enum.TryParse<PaymentMode>(request.PaymentMode, true, out var pMode);

            var (startDate, endDate) = ParseSessionDates(request.SessionLabel);
            var newAssignment = new RoomAssignment
            {
                BedId = targetBed.Id,
                StudentId = student.Id,
                AssignedDate = now,
                MonthlyRentAmount = request.ContractFee,
                AssignmentType = shiftingBed ? AssignmentType.TRANSFER : AssignmentType.RENEWAL,
                Remarks = request.Remarks ?? $"Reserved & Confirmed ({request.SessionLabel}: 1 Aug – 31 May) • Deposit ₹{request.BookingDepositAmount:N0} ({receiptNumber})",
                SessionLabel = request.SessionLabel,
                ContractStartDate = startDate,
                ContractEndDate = endDate,
                AssignedByUserId = processedByUserId,
                CreatedAt = now
            };
            _dbContext.RoomAssignments.Add(newAssignment);

            if (request.ContractFee > 0)
            {
                var renewalInvoice = new RentInvoice
                {
                    StudentId = student.Id,
                    BedId = targetBed.Id,
                    BillingMonth = 8,
                    BillingYear = startDate.Year,
                    TotalAmount = request.ContractFee,
                    PaidAmount = request.BookingDepositAmount,
                    DueDate = startDate.AddDays(5),
                    Status = request.BookingDepositAmount >= request.ContractFee ? InvoiceStatus.PAID : InvoiceStatus.PARTIALLY_PAID,
                    InvoiceNumber = $"INV-{request.SessionLabel.Replace("-", "")}-{student.RollNumber}-{Guid.NewGuid().ToString()[..4].ToUpper()}",
                    CreatedAt = now
                };
                _dbContext.RentInvoices.Add(renewalInvoice);

                _dbContext.Payments.Add(new Payment
                {
                    RentInvoiceId = renewalInvoice.Id,
                    Amount = request.BookingDepositAmount,
                    PaymentDate = now,
                    PaymentMode = pMode,
                    TransactionReference = string.IsNullOrWhiteSpace(request.TransactionReference)
                        ? $"{pMode}-BOOKING-{now:yyyyMMdd}"
                        : request.TransactionReference.Trim(),
                    ReceiptNumber = receiptNumber,
                    ProcessedByUserId = processedByUserId,
                    CreatedAt = now
                });
            }

            await _dbContext.SaveChangesAsync();
            if (transaction != null) await transaction.CommitAsync();

            var user = await _userManager.FindByIdAsync(student.UserId.ToString());
            var studentName = user != null ? $"{user.FirstName} {user.LastName}" : student.RollNumber;

            return new RoomAssignmentDto(
                newAssignment.Id,
                targetBed.Id,
                targetBed.BedCode,
                student.Id,
                studentName,
                newAssignment.AssignedDate,
                newAssignment.VacatedDate,
                newAssignment.MonthlyRentAmount,
                newAssignment.AssignmentType.ToString(),
                newAssignment.Remarks,
                student.RollNumber
            );
        }
        catch
        {
            if (transaction != null) await transaction.RollbackAsync();
            throw;
        }
    }

    private static string GenerateRandomStudentPassword()
    {
        const string upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
        const string lower = "abcdefghjkmnpqrstuvwxyz";
        const string digits = "23456789";
        var bytes = System.Security.Cryptography.RandomNumberGenerator.GetBytes(8);
        return $"GV@{upper[bytes[0] % upper.Length]}{lower[bytes[1] % lower.Length]}{digits[bytes[2] % digits.Length]}{upper[bytes[3] % upper.Length]}{lower[bytes[4] % lower.Length]}{digits[bytes[5] % digits.Length]}{lower[bytes[6] % lower.Length]}{digits[bytes[7] % digits.Length]}";
    }

    private async Task<string> GenerateUniqueGvIdAsync(Bed? bed = null)
    {
        var existingCodes = await _dbContext.Students
            .Where(s => s.RollNumber.StartsWith("GV"))
            .Select(s => s.RollNumber)
            .ToListAsync();

        var existingSet = new HashSet<string>(existingCodes, StringComparer.OrdinalIgnoreCase);

        if (bed?.Room?.Floor?.Building != null)
        {
            var bCode = bed.Room.Floor.Building.Code.Trim().ToUpperInvariant();
            var roomPart = bed.Room.RoomNumber.Trim().ToUpperInvariant();
            var bedSuffix = (bed.BedCode.Split('-').LastOrDefault() ?? "A").Trim().ToUpperInvariant();
            var baseId = $"GV-{bCode}-{roomPart}-{bedSuffix}";
            if (!existingSet.Contains(baseId))
                return baseId;

            int suffixNum = 2;
            while (true)
            {
                var candidate = $"{baseId}-{suffixNum}";
                if (!existingSet.Contains(candidate))
                    return candidate;
                suffixNum++;
            }
        }

        var year = DateTime.UtcNow.Year;
        int sequence = existingCodes.Count + 1;

        while (true)
        {
            var candidate = $"GV-{year}-{sequence:D4}";
            if (!existingSet.Contains(candidate))
            {
                return candidate;
            }
            sequence++;
        }
    }
}
