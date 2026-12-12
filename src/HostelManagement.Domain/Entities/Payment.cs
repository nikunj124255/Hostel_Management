using System;
using HostelManagement.Domain.Common;
using HostelManagement.Domain.Enums;

namespace HostelManagement.Domain.Entities;

public class Payment : BaseEntity
{
    public Guid RentInvoiceId { get; set; }
    public RentInvoice RentInvoice { get; set; } = null!;

    public decimal Amount { get; set; }
    public DateTime PaymentDate { get; set; } = DateTime.UtcNow;
    public PaymentMode PaymentMode { get; set; } = PaymentMode.CASH;
    public string TransactionReference { get; set; } = string.Empty;
    public string ReceiptNumber { get; set; } = string.Empty;

    public Guid ProcessedByUserId { get; set; }
}
