using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using HostelManagement.Application.Common.Interfaces;
using HostelManagement.Application.DTOs.Billing;
using HostelManagement.Domain.Entities;
using HostelManagement.Domain.Enums;
using HostelManagement.Infrastructure.Identity;
using HostelManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace HostelManagement.Infrastructure.Services;

public class RentBillingService : IRentBillingService
{
    private readonly ApplicationDbContext _dbContext;
    private readonly UserManager<ApplicationUser> _userManager;

    public RentBillingService(ApplicationDbContext dbContext, UserManager<ApplicationUser> userManager)
    {
        _dbContext = dbContext;
        _userManager = userManager;
    }

    public async Task<int> GenerateMonthlyInvoicesAsync(GenerateInvoicesRequestDto request)
    {
        var activeStudents = await _dbContext.Students
            .Include(s => s.AssignedBed)
                .ThenInclude(b => b!.Room)
            .Where(s => s.Status == StudentStatus.ACTIVE && s.AssignedBedId != null)
            .ToListAsync();

        int generatedCount = 0;

        foreach (var student in activeStudents)
        {
            if (student.AssignedBed == null) continue;

            bool invoiceExists = await _dbContext.RentInvoices.AnyAsync(i =>
                i.StudentId == student.Id &&
                i.BillingMonth == request.Month &&
                i.BillingYear == request.Year);

            if (!invoiceExists)
            {
                var roomRent = student.AssignedBed.Room.MonthlyRent;
                var invoiceNumber = $"INV-{request.Year}{request.Month:D2}-{student.RollNumber}";

                var invoice = new RentInvoice
                {
                    StudentId = student.Id,
                    BedId = student.AssignedBedId ?? student.AssignedBed.Id,
                    BillingMonth = request.Month,
                    BillingYear = request.Year,
                    TotalAmount = roomRent,
                    PaidAmount = 0,
                    DueDate = request.DueDate,
                    Status = DateTime.UtcNow > request.DueDate ? InvoiceStatus.OVERDUE : InvoiceStatus.PENDING,
                    InvoiceNumber = invoiceNumber,
                    CreatedAt = DateTime.UtcNow
                };

                _dbContext.RentInvoices.Add(invoice);
                generatedCount++;
            }
        }

        await _dbContext.SaveChangesAsync();
        return generatedCount;
    }

    public async Task<List<RentInvoiceDto>> GetInvoicesByStudentIdAsync(Guid studentId)
    {
        var invoices = await _dbContext.RentInvoices
            .Include(i => i.Student)
            .Include(i => i.Bed)
            .Include(i => i.Payments)
            .Where(i => i.StudentId == studentId)
            .OrderByDescending(i => i.BillingYear)
            .ThenByDescending(i => i.BillingMonth)
            .ToListAsync();

        var student = await _dbContext.Students.FirstOrDefaultAsync(s => s.Id == studentId);
        var user = student != null ? await _userManager.FindByIdAsync(student.UserId.ToString()) : null;
        var studentName = user != null ? $"{user.FirstName} {user.LastName}" : "Student";

        return invoices.Select(i => MapToRentInvoiceDto(i, studentName)).ToList();
    }

    public async Task<RentInvoiceDto> GetInvoiceByIdAsync(Guid invoiceId)
    {
        var invoice = await _dbContext.RentInvoices
            .Include(i => i.Student)
            .Include(i => i.Bed)
            .Include(i => i.Payments)
            .FirstOrDefaultAsync(i => i.Id == invoiceId);

        if (invoice == null)
            throw new KeyNotFoundException("Rent invoice not found.");

        var user = await _userManager.FindByIdAsync(invoice.Student.UserId.ToString());
        var studentName = user != null ? $"{user.FirstName} {user.LastName}" : invoice.Student.RollNumber;

        return MapToRentInvoiceDto(invoice, studentName);
    }

    public async Task<List<RentInvoiceDto>> GetInvoicesByBuildingIdAsync(Guid buildingId)
    {
        var invoices = await _dbContext.RentInvoices
            .Include(i => i.Student)
            .Include(i => i.Bed)
                .ThenInclude(b => b.Room)
                    .ThenInclude(r => r.Floor)
            .Include(i => i.Payments)
            .Where(i => i.Bed.Room.Floor.BuildingId == buildingId)
            .OrderByDescending(i => i.BillingYear)
            .ThenByDescending(i => i.BillingMonth)
            .ToListAsync();

        var result = new List<RentInvoiceDto>();
        foreach (var i in invoices)
        {
            var user = await _userManager.FindByIdAsync(i.Student.UserId.ToString());
            var studentName = user != null ? $"{user.FirstName} {user.LastName}" : i.Student.RollNumber;
            result.Add(MapToRentInvoiceDto(i, studentName));
        }

        return result;
    }

    public async Task<List<RentInvoiceDto>> GetAllInvoicesAsync()
    {
        var invoices = await _dbContext.RentInvoices
            .Include(i => i.Student)
            .Include(i => i.Bed)
            .Include(i => i.Payments)
            .OrderByDescending(i => i.CreatedAt)
            .ToListAsync();

        var result = new List<RentInvoiceDto>();
        foreach (var i in invoices)
        {
            var user = await _userManager.FindByIdAsync(i.Student.UserId.ToString());
            var studentName = user != null ? $"{user.FirstName} {user.LastName}".Trim() : i.Student.RollNumber;
            result.Add(MapToRentInvoiceDto(i, studentName));
        }

        return result;
    }

    public async Task<PaymentDto> RecordPaymentAsync(RecordPaymentRequestDto request, Guid processedByUserId)
    {
        var invoice = await _dbContext.RentInvoices
            .Include(i => i.Payments)
            .FirstOrDefaultAsync(i => i.Id == request.RentInvoiceId);

        if (invoice == null)
            throw new KeyNotFoundException("Invoice not found.");

        if (invoice.Status == InvoiceStatus.PAID)
            throw new InvalidOperationException("Invoice is already fully paid.");

        Enum.TryParse<PaymentMode>(request.PaymentMode, true, out var pMode);

        var receiptNumber = $"REC-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}";

        var payment = new Payment
        {
            RentInvoiceId = invoice.Id,
            Amount = request.Amount,
            PaymentDate = DateTime.UtcNow,
            PaymentMode = pMode,
            TransactionReference = request.TransactionReference ?? "CASH-ENTRY",
            ReceiptNumber = receiptNumber,
            ProcessedByUserId = processedByUserId,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.Payments.Add(payment);

        invoice.PaidAmount += request.Amount;
        if (invoice.PaidAmount >= invoice.TotalAmount)
        {
            invoice.Status = InvoiceStatus.PAID;
        }
        else if (invoice.PaidAmount > 0)
        {
            invoice.Status = InvoiceStatus.PARTIALLY_PAID;
        }

        // Trigger instant student portal access approval request once payment succeeds
        var student = await _dbContext.Students.FirstOrDefaultAsync(s => s.Id == invoice.StudentId);
        if (student != null && string.Equals(student.PortalRequestStatus, "NONE", StringComparison.OrdinalIgnoreCase))
        {
            student.PortalRequestStatus = "PENDING";
            student.PortalRequestedAt = DateTime.UtcNow;
        }

        await _dbContext.SaveChangesAsync();

        return new PaymentDto(
            payment.Id,
            payment.RentInvoiceId,
            payment.Amount,
            payment.PaymentDate,
            payment.PaymentMode.ToString(),
            payment.TransactionReference,
            payment.ReceiptNumber
        );
    }

    public async Task<PaymentDto> RecordStudentPaymentAsync(Guid userId, RecordPaymentRequestDto request)
    {
        var student = await _dbContext.Students.FirstOrDefaultAsync(s => s.UserId == userId);
        if (student == null)
            throw new KeyNotFoundException("Student profile not found.");

        var invoice = await _dbContext.RentInvoices.FirstOrDefaultAsync(i => i.Id == request.RentInvoiceId);
        if (invoice == null || invoice.StudentId != student.Id)
            throw new UnauthorizedAccessException("Invoice not found for this student.");

        var remaining = invoice.TotalAmount - invoice.PaidAmount;
        if (request.Amount <= 0 || request.Amount > remaining)
            throw new InvalidOperationException($"Payment amount must be between ₹1 and ₹{remaining:N0}.");

        return await RecordPaymentAsync(request, userId);
    }

    public async Task<BillingSummaryDto> GetBillingSummaryAsync(Guid? buildingId)
    {
        IQueryable<RentInvoice> query = _dbContext.RentInvoices;

        if (buildingId.HasValue)
        {
            query = query.Where(i => i.Bed.Room.Floor.BuildingId == buildingId.Value);
        }

        var invoices = await query.ToListAsync();

        decimal totalBilled = invoices.Sum(i => i.TotalAmount);
        decimal totalCollected = invoices.Sum(i => i.PaidAmount);
        decimal totalPending = invoices.Where(i => i.Status == InvoiceStatus.PENDING || i.Status == InvoiceStatus.PARTIALLY_PAID).Sum(i => i.TotalAmount - i.PaidAmount);
        decimal totalOverdue = invoices.Where(i => i.Status == InvoiceStatus.OVERDUE).Sum(i => i.TotalAmount - i.PaidAmount);

        return new BillingSummaryDto(
            totalBilled,
            totalCollected,
            totalPending,
            totalOverdue,
            invoices.Count,
            invoices.Count(i => i.Status == InvoiceStatus.PAID),
            invoices.Count(i => i.Status == InvoiceStatus.OVERDUE)
        );
    }

    public async Task<CollectiveRevenueOverviewDto> GetBuildingRevenueReportAsync()
    {
        var buildings = await _dbContext.Buildings
            .Include(b => b.Floors)
                .ThenInclude(f => f.Rooms)
                    .ThenInclude(r => r.Beds)
            .Where(b => b.IsActive)
            .OrderBy(b => b.Code)
            .ToListAsync();

        var invoices = await _dbContext.RentInvoices
            .Include(i => i.Bed)
                .ThenInclude(b => b.Room)
                    .ThenInclude(r => r.Floor)
            .Include(i => i.Payments)
            .ToListAsync();

        var buildingItems = new List<BuildingRevenueItemDto>();

        foreach (var b in buildings)
        {
            var allBeds = b.Floors.SelectMany(f => f.Rooms).SelectMany(r => r.Beds).ToList();
            int totalBeds = allBeds.Count;
            int occupiedBeds = allBeds.Count(bed => bed.Status == BedStatus.OCCUPIED);

            var bInvoices = invoices.Where(i =>
                i.Bed?.Room?.Floor?.BuildingId == b.Id ||
                (i.Bed?.BedCode != null && i.Bed.BedCode.StartsWith($"{b.Code}-", StringComparison.OrdinalIgnoreCase))
            ).ToList();

            decimal totalBilled = bInvoices.Sum(i => i.TotalAmount);
            decimal collected = bInvoices.Sum(i => i.PaidAmount);
            decimal pending = bInvoices
                .Where(i => i.Status == InvoiceStatus.PENDING || i.Status == InvoiceStatus.PARTIALLY_PAID)
                .Sum(i => Math.Max(0, i.TotalAmount - i.PaidAmount));
            decimal overdue = bInvoices
                .Where(i => i.Status == InvoiceStatus.OVERDUE)
                .Sum(i => Math.Max(0, i.TotalAmount - i.PaidAmount));
            double collectionPct = totalBilled > 0
                ? Math.Round((double)(collected / totalBilled) * 100.0, 1)
                : 0.0;
            int paymentCount = bInvoices.Sum(i => i.Payments?.Count ?? 0);

            buildingItems.Add(new BuildingRevenueItemDto(
                b.Id,
                b.Name,
                b.Code,
                b.BuildingType.ToString(),
                occupiedBeds,
                totalBeds,
                totalBilled,
                collected,
                pending,
                overdue,
                collectionPct,
                bInvoices.Count,
                paymentCount
            ));
        }

        decimal colBilled = buildingItems.Sum(x => x.TotalBilled);
        decimal colCollected = buildingItems.Sum(x => x.CollectedRevenue);
        decimal colPending = buildingItems.Sum(x => x.PendingRevenue);
        decimal colOverdue = buildingItems.Sum(x => x.OverdueRevenue);
        double colPct = colBilled > 0 ? Math.Round((double)(colCollected / colBilled) * 100.0, 1) : 0.0;

        return new CollectiveRevenueOverviewDto(
            buildingItems.Count,
            buildingItems.Count(x => x.TotalBilled > 0 || x.CollectedRevenue > 0),
            colBilled,
            colCollected,
            colPending,
            colOverdue,
            colPct,
            buildingItems
        );
    }

    private static RentInvoiceDto MapToRentInvoiceDto(RentInvoice invoice, string studentName)
    {
        var payments = invoice.Payments?.Select(p => new PaymentDto(
            p.Id, p.RentInvoiceId, p.Amount, p.PaymentDate, p.PaymentMode.ToString(), p.TransactionReference, p.ReceiptNumber
        )).ToList() ?? new List<PaymentDto>();

        return new RentInvoiceDto(
            invoice.Id,
            invoice.StudentId,
            studentName,
            invoice.Student?.RollNumber ?? "",
            invoice.BedId,
            invoice.Bed?.BedCode ?? "",
            invoice.BillingMonth,
            invoice.BillingYear,
            invoice.TotalAmount,
            invoice.PaidAmount,
            invoice.TotalAmount - invoice.PaidAmount,
            invoice.DueDate,
            invoice.Status.ToString(),
            invoice.InvoiceNumber,
            payments
        );
    }
}
