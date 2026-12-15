using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using HostelManagement.Application.Common.Interfaces;
using HostelManagement.Application.DTOs.Infrastructure;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HostelManagement.API.Controllers;

[ApiController]
[Route("api/v1/infrastructure")]
public class InfrastructureController : ControllerBase
{
    private readonly IInfrastructureService _infrastructureService;

    public InfrastructureController(IInfrastructureService infrastructureService)
    {
        _infrastructureService = infrastructureService;
    }

    [Authorize(Roles = "ADMIN,SUPERVISOR,WARDEN")]
    [HttpGet("hostels")]
    public async Task<ActionResult<List<HostelDto>>> GetHostels()
    {
        var hostels = await _infrastructureService.GetAllHostelsAsync();
        return Ok(hostels);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPost("hostels")]
    public async Task<ActionResult<HostelDto>> CreateHostel([FromBody] CreateHostelDto dto)
    {
        var hostel = await _infrastructureService.CreateHostelAsync(dto);
        return CreatedAtAction(nameof(GetHostels), new { id = hostel.Id }, hostel);
    }

    [Authorize(Roles = "ADMIN,SUPERVISOR,WARDEN")]
    [HttpGet("buildings")]
    public async Task<ActionResult<List<BuildingDto>>> GetBuildings()
    {
        var buildings = await _infrastructureService.GetAllBuildingsAsync();
        return Ok(buildings);
    }

    [Authorize(Policy = "BuildingAccess")]
    [HttpGet("buildings/{buildingId}")]
    public async Task<ActionResult<BuildingDto>> GetBuilding(Guid buildingId)
    {
        var building = await _infrastructureService.GetBuildingByIdAsync(buildingId);
        return Ok(building);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPost("buildings")]
    public async Task<ActionResult<BuildingDto>> CreateBuilding([FromBody] CreateBuildingDto dto)
    {
        var building = await _infrastructureService.CreateBuildingAsync(dto);
        return Ok(building);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPut("buildings/{buildingId}")]
    public async Task<ActionResult<BuildingDto>> UpdateBuilding(Guid buildingId, [FromBody] UpdateBuildingDto dto)
    {
        var building = await _infrastructureService.UpdateBuildingAsync(buildingId, dto);
        return Ok(building);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPut("buildings/{buildingId}/capacity")]
    public async Task<ActionResult<BuildingDto>> UpdateBuildingCapacity(Guid buildingId, [FromBody] UpdateBuildingCapacityDto dto)
    {
        var building = await _infrastructureService.UpdateBuildingCapacityAsync(buildingId, dto);
        return Ok(building);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpDelete("buildings/{buildingId}")]
    public async Task<ActionResult> DeleteBuilding(Guid buildingId)
    {
        await _infrastructureService.DeleteBuildingAsync(buildingId);
        return Ok(new { message = "Building permanently deleted." });
    }

    [Authorize(Policy = "BuildingAccess")]
    [HttpGet("buildings/{buildingId}/map")]
    public async Task<ActionResult<BuildingMapDto>> GetBuildingMap(Guid buildingId)
    {
        var map = await _infrastructureService.GetBuildingMapAsync(buildingId);
        return Ok(map);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPost("rooms")]
    public async Task<ActionResult<RoomDto>> CreateRoom([FromBody] CreateRoomDto dto)
    {
        var room = await _infrastructureService.CreateRoomAsync(dto);
        return Ok(room);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPut("beds/{bedId}/status")]
    public async Task<ActionResult<BedDto>> UpdateBedStatus(Guid bedId, [FromBody] UpdateBedStatusDto dto)
    {
        var bed = await _infrastructureService.UpdateBedStatusAsync(bedId, dto);
        return Ok(bed);
    }

    [Authorize(Roles = "ADMIN,SUPERVISOR,WARDEN")]
    [HttpGet("occupancy")]
    public async Task<ActionResult<OccupancyStatsDto>> GetOccupancyStats()
    {
        var stats = await _infrastructureService.GetOverallOccupancyStatsAsync();
        return Ok(stats);
    }
}
