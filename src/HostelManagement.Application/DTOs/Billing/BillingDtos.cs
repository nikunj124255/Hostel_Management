using System;
using System.Collections.Generic;

namespace HostelManagement.Application.DTOs.Billing;

public record RentInvoiceDto(
    Guid Id,
    Guid StudentId,
    string StudentName,
    string RollNumber,
    Guid BedId,
    string BedCode,
    int BillingMonth,
    int BillingYear,
    decimal TotalAmount,
    decimal PaidAmount,
    decimal PendingAmount,
    DateTime DueDate,
    string Status,
    string InvoiceNumber,
    List<PaymentDto> Payments
);

public record PaymentDto(
    Guid Id,
    Guid RentInvoiceId,
    decimal Amount,
    DateTime PaymentDate,
    string PaymentMode,
    string TransactionReference,
    string ReceiptNumber
);

public record GenerateInvoicesRequestDto(int Month, int Year, DateTime DueDate);
public record RecordPaymentRequestDto(Guid RentInvoiceId, decimal Amount, string PaymentMode, string? TransactionReference);
public record BillingSummaryDto(
    decimal TotalBilled,
    decimal TotalCollected,
    decimal TotalPending,
    decimal TotalOverdue,
    int TotalInvoicesCount,
    int PaidInvoicesCount,
    int OverdueInvoicesCount
);

public record BuildingRevenueItemDto(
    Guid BuildingId,
    string BuildingName,
    string BuildingCode,
    string BuildingType,
    int OccupiedBeds,
    int TotalBeds,
    decimal TotalBilled,
    decimal CollectedRevenue,
    decimal PendingRevenue,
    decimal OverdueRevenue,
    double CollectionPercentage,
    int InvoiceCount,
    int PaymentCount
);

public record CollectiveRevenueOverviewDto(
    int TotalBuildings,
    int ActiveRevenueBuildings,
    decimal TotalBilled,
    decimal TotalCollected,
    decimal TotalPending,
    decimal TotalOverdue,
    double CollectionPercentage,
    List<BuildingRevenueItemDto> Buildings
);
