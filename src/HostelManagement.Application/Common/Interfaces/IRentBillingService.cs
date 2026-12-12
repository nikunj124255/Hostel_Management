using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using HostelManagement.Application.DTOs.Billing;

namespace HostelManagement.Application.Common.Interfaces;

public interface IRentBillingService
{
    Task<int> GenerateMonthlyInvoicesAsync(GenerateInvoicesRequestDto request);
    Task<List<RentInvoiceDto>> GetInvoicesByStudentIdAsync(Guid studentId);
    Task<RentInvoiceDto> GetInvoiceByIdAsync(Guid invoiceId);
    Task<List<RentInvoiceDto>> GetInvoicesByBuildingIdAsync(Guid buildingId);
    Task<PaymentDto> RecordPaymentAsync(RecordPaymentRequestDto request, Guid processedByUserId);
    Task<BillingSummaryDto> GetBillingSummaryAsync(Guid? buildingId);
}
