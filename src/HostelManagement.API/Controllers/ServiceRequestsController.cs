using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading.Tasks;
using HostelManagement.Application.Common.Interfaces;
using HostelManagement.Application.DTOs.ServiceRequests;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HostelManagement.API.Controllers;

[ApiController]
[Route("api/v1/service-requests")]
public class ServiceRequestsController : ControllerBase
{
    private readonly IServiceRequestService _serviceRequestService;

    public ServiceRequestsController(IServiceRequestService serviceRequestService)
    {
        _serviceRequestService = serviceRequestService;
    }

    [Authorize(Roles = "STUDENT")]
    [HttpPost]
    public async Task<ActionResult<ServiceRequestDto>> CreateRequest([FromBody] CreateServiceRequestDto request)
    {
        var userIdClaim = User.FindFirst("userId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        var result = await _serviceRequestService.CreateRequestAsync(request, userId);
        return Ok(result);
    }

    [Authorize(Roles = "STUDENT")]
    [HttpGet("my")]
    public async Task<ActionResult<List<ServiceRequestDto>>> GetMyRequests()
    {
        var userIdClaim = User.FindFirst("userId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        var list = await _serviceRequestService.GetRequestsByStudentUserIdAsync(userId);
        return Ok(list);
    }

    [Authorize(Policy = "BuildingAccess")]
    [HttpGet("building/{buildingId}")]
    public async Task<ActionResult<List<ServiceRequestDto>>> GetBuildingRequests(Guid buildingId)
    {
        var list = await _serviceRequestService.GetRequestsByBuildingIdAsync(buildingId);
        return Ok(list);
    }

    [Authorize(Roles = "ADMIN,SUPERVISOR")]
    [HttpPatch("{id}/status")]
    public async Task<ActionResult<ServiceRequestDto>> UpdateStatus(Guid id, [FromBody] UpdateServiceRequestStatusDto dto)
    {
        var result = await _serviceRequestService.UpdateRequestStatusAsync(id, dto);
        return Ok(result);
    }
}
