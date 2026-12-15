using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading.Tasks;
using HostelManagement.Application.Common.Interfaces;
using HostelManagement.Application.DTOs.Billing;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HostelManagement.API.Controllers;

[ApiController]
[Route("api/v1/billing")]
public class BillingController : ControllerBase
{
    private readonly IRentBillingService _billingService;

    public BillingController(IRentBillingService billingService)
    {
        _billingService = billingService;
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPost("invoices/generate")]
    public async Task<ActionResult> GenerateMonthlyInvoices([FromBody] GenerateInvoicesRequestDto request)
    {
        int count = await _billingService.GenerateMonthlyInvoicesAsync(request);
        return Ok(new { message = $"Generated {count} monthly rent invoices.", generatedCount = count });
    }

    [Authorize]
    [HttpGet("student/{studentId}/invoices")]
    public async Task<ActionResult<List<RentInvoiceDto>>> GetStudentInvoices(Guid studentId)
    {
        var invoices = await _billingService.GetInvoicesByStudentIdAsync(studentId);
        return Ok(invoices);
    }

    [Authorize(Policy = "BuildingAccess")]
    [HttpGet("building/{buildingId}/invoices")]
    public async Task<ActionResult<List<RentInvoiceDto>>> GetBuildingInvoices(Guid buildingId)
    {
        var invoices = await _billingService.GetInvoicesByBuildingIdAsync(buildingId);
        return Ok(invoices);
    }

    [Authorize(Roles = "ADMIN,SUPERVISOR")]
    [HttpGet("invoices")]
    public async Task<ActionResult<List<RentInvoiceDto>>> GetAllInvoices()
    {
        var invoices = await _billingService.GetAllInvoicesAsync();
        return Ok(invoices);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPost("payments")]
    public async Task<ActionResult<PaymentDto>> RecordPayment([FromBody] RecordPaymentRequestDto request)
    {
        var userIdClaim = User.FindFirst("userId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        _ = Guid.TryParse(userIdClaim, out var userId);

        var payment = await _billingService.RecordPaymentAsync(request, userId);
        return Ok(payment);
    }

    [Authorize(Roles = "ADMIN,SUPERVISOR")]
    [HttpGet("summary")]
    public async Task<ActionResult<BillingSummaryDto>> GetSummary([FromQuery] Guid? buildingId)
    {
        var summary = await _billingService.GetBillingSummaryAsync(buildingId);
        return Ok(summary);
    }

    [Authorize(Roles = "ADMIN,SUPERVISOR")]
    [HttpGet("revenue-by-building")]
    public async Task<ActionResult<CollectiveRevenueOverviewDto>> GetBuildingRevenueReport()
    {
        var report = await _billingService.GetBuildingRevenueReportAsync();
        return Ok(report);
    }
}
