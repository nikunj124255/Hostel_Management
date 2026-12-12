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
                    student.RollNumber = await GenerateUniqueGvIdAsync();
                }
            }
            else
            {
                if (string.IsNullOrWhiteSpace(request.StudentName))
                    throw new ArgumentException("Student name or an existing StudentId is required.");

                var gvId = await GenerateUniqueGvIdAsync();
                var nameParts = request.StudentName.Trim().Split(' ', 2, StringSplitOptions.RemoveEmptyEntries);
                var firstName = nameParts.Length > 0 ? nameParts[0] : request.StudentName.Trim();
                var lastName = nameParts.Length > 1 ? nameParts[1] : "";
                var email = string.IsNullOrWhiteSpace(request.StudentEmail)
                    ? $"{gvId.ToLowerInvariant()}@greenview.com"
                    : request.StudentEmail.Trim();

                var newUser = new ApplicationUser
                {
                    UserName = email,
                    Email = email,
                    FirstName = firstName,
                    LastName = lastName,
                    UserRole = UserRole.STUDENT,
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow
                };

                var createResult = await _userManager.CreateAsync(newUser, "Student@123456");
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
                    Status = StudentStatus.ACTIVE
                };
                _dbContext.Students.Add(student);
            }

            if (student.AssignedBedId != null)
                throw new InvalidOperationException($"Student is already assigned to bed code {student.AssignedBed?.BedCode}. Use Transfer endpoint instead.");

            var bed = await _dbContext.Beds.FirstOrDefaultAsync(b => b.Id == request.BedId);
            if (bed == null)
                throw new KeyNotFoundException("Bed not found.");

            if (bed.Status != BedStatus.AVAILABLE)
                throw new InvalidOperationException($"Bed {bed.BedCode} is currently {bed.Status} and cannot be assigned.");

            if (bed.CurrentStudentId != null)
                throw new InvalidOperationException($"Bed {bed.BedCode} is already occupied by another student.");

            // Mutate state inside transaction
            bed.Status = BedStatus.OCCUPIED;
            bed.CurrentStudentId = student.Id;

            student.AssignedBedId = bed.Id;
            student.Status = StudentStatus.ACTIVE;

            var assignment = new RoomAssignment
            {
                BedId = bed.Id,
                StudentId = student.Id,
                AssignedDate = DateTime.UtcNow,
                MonthlyRentAmount = request.MonthlyRentAmount,
                AssignmentType = AssignmentType.INITIAL,
                Remarks = request.Remarks ?? "Initial bed allocation",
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

            return new RoomAssignmentDto(
                assignment.Id,
                bed.Id,
                bed.BedCode,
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
            var targetBed = await _dbContext.Beds.FirstOrDefaultAsync(b => b.Id == request.NewBedId);

            if (targetBed == null)
                throw new KeyNotFoundException("Target bed not found.");

            if (targetBed.Status != BedStatus.AVAILABLE || targetBed.CurrentStudentId != null)
                throw new InvalidOperationException($"Target bed {targetBed.BedCode} is not available.");

            // Vacate old bed if exists
            if (currentBed != null)
            {
                currentBed.Status = BedStatus.AVAILABLE;
                currentBed.CurrentStudentId = null;

                var previousAssignment = await _dbContext.RoomAssignments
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

            // Fetch target bed room rent
            var targetRoom = await _dbContext.Rooms.FirstOrDefaultAsync(r => r.Id == targetBed.RoomId);
            decimal rent = targetRoom?.MonthlyRent ?? 0;

            var newAssignment = new RoomAssignment
            {
                BedId = targetBed.Id,
                StudentId = student.Id,
                AssignedDate = DateTime.UtcNow,
                MonthlyRentAmount = rent,
                AssignmentType = AssignmentType.TRANSFER,
                Remarks = request.Remarks,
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
                newAssignment.Remarks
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

            var currentBed = await _dbContext.Beds.FirstOrDefaultAsync(b => b.Id == student.AssignedBedId);
            if (currentBed != null)
            {
                currentBed.Status = BedStatus.AVAILABLE;
                currentBed.CurrentStudentId = null;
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

    private async Task<string> GenerateUniqueGvIdAsync()
    {
        var year = DateTime.UtcNow.Year;
        var existingCodes = await _dbContext.Students
            .Where(s => s.RollNumber.StartsWith("GV"))
            .Select(s => s.RollNumber)
            .ToListAsync();

        var existingSet = new HashSet<string>(existingCodes, StringComparer.OrdinalIgnoreCase);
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
