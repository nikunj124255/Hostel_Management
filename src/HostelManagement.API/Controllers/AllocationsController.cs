using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading.Tasks;
using HostelManagement.Application.Common.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HostelManagement.API.Controllers;

[ApiController]
[Route("api/v1/allocations")]
public class AllocationsController : ControllerBase
{
    private readonly IBedAllocationService _allocationService;

    public AllocationsController(IBedAllocationService allocationService)
    {
        _allocationService = allocationService;
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPost("assign")]
    public async Task<ActionResult<RoomAssignmentDto>> AssignBed([FromBody] AssignBedRequestDto request)
    {
        var userIdClaim = User.FindFirst("userId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        _ = Guid.TryParse(userIdClaim, out var userId);

        var assignment = await _allocationService.AssignBedAsync(request, userId);
        return Ok(assignment);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPost("transfer")]
    public async Task<ActionResult<RoomAssignmentDto>> TransferBed([FromBody] TransferBedRequestDto request)
    {
        var userIdClaim = User.FindFirst("userId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        _ = Guid.TryParse(userIdClaim, out var userId);

        var assignment = await _allocationService.TransferBedAsync(request, userId);
        return Ok(assignment);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPost("vacate")]
    public async Task<IActionResult> VacateBed([FromBody] VacateBedRequestDto request)
    {
        var userIdClaim = User.FindFirst("userId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        _ = Guid.TryParse(userIdClaim, out var userId);

        await _allocationService.VacateBedAsync(request, userId);
        return Ok(new { message = "Bed vacated successfully." });
    }

    [Authorize(Roles = "ADMIN,SUPERVISOR,WARDEN")]
    [HttpGet("students")]
    public async Task<ActionResult<List<StudentSummaryDto>>> GetStudents()
    {
        var students = await _allocationService.GetStudentsAsync();
        return Ok(students);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPut("students/{studentId}/photo")]
    public async Task<ActionResult<StudentSummaryDto>> UpdateStudentPhoto(Guid studentId, [FromBody] UpdateStudentPhotoDto dto)
    {
        var updated = await _allocationService.UpdateStudentPhotoAsync(studentId, dto);
        return Ok(updated);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPut("students/{studentId}")]
    public async Task<ActionResult<StudentSummaryDto>> UpdateStudentDetails(Guid studentId, [FromBody] UpdateStudentDetailsDto dto)
    {
        var updated = await _allocationService.UpdateStudentDetailsAsync(studentId, dto);
        return Ok(updated);
    }

    [Authorize]
    [HttpGet("student/{studentId}/history")]
    public async Task<ActionResult<List<RoomAssignmentDto>>> GetStudentHistory(Guid studentId)
    {
        var history = await _allocationService.GetStudentAssignmentHistoryAsync(studentId);
        return Ok(history);
    }

    [Authorize(Roles = "ADMIN,SUPERVISOR,WARDEN")]
    [HttpGet("contracts")]
    public async Task<ActionResult<List<ContractCycleDto>>> GetContractCycles([FromQuery] string? session = null)
    {
        var contracts = await _allocationService.GetContractCyclesAsync(session);
        return Ok(contracts);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPost("renew")]
    public async Task<ActionResult<RoomAssignmentDto>> RenewContract([FromBody] RenewContractRequestDto request)
    {
        var userIdClaim = User.FindFirst("userId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        _ = Guid.TryParse(userIdClaim, out var userId);

        var result = await _allocationService.RenewContractAsync(request, userId);
        return Ok(result);
    }
}
