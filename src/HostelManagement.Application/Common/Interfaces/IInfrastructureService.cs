using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using HostelManagement.Application.DTOs.Infrastructure;

namespace HostelManagement.Application.Common.Interfaces;

public interface IInfrastructureService
{
    // Hostels
    Task<List<HostelDto>> GetAllHostelsAsync();
    Task<HostelDto> GetHostelByIdAsync(Guid hostelId);
    Task<HostelDto> CreateHostelAsync(CreateHostelDto dto);

    // Buildings
    Task<List<BuildingDto>> GetAllBuildingsAsync();
    Task<List<BuildingDto>> GetBuildingsByHostelIdAsync(Guid hostelId);
    Task<BuildingDto> GetBuildingByIdAsync(Guid buildingId);
    Task<BuildingDto> CreateBuildingAsync(CreateBuildingDto dto);
    Task<BuildingDto> UpdateBuildingAsync(Guid buildingId, UpdateBuildingDto dto);
    Task<BuildingDto> UpdateBuildingCapacityAsync(Guid buildingId, UpdateBuildingCapacityDto dto);
    Task DeleteBuildingAsync(Guid buildingId);

    // Interactive Map Hierarchy
    Task<BuildingMapDto> GetBuildingMapAsync(Guid buildingId);

    // Rooms & Beds
    Task<RoomDto> CreateRoomAsync(CreateRoomDto dto);
    Task<BedDto> CreateBedAsync(CreateBedDto dto);
    Task<BedDto> UpdateBedStatusAsync(Guid bedId, UpdateBedStatusDto dto);
    Task<OccupancyStatsDto> GetOverallOccupancyStatsAsync();
}
