using System;
using System.Collections.Generic;

namespace HostelManagement.Application.DTOs.Infrastructure;

public record HostelDto(
    Guid Id,
    string Name,
    string Address,
    string ContactPhone,
    string ContactEmail,
    int TotalBuildings,
    int TotalRooms,
    int TotalBeds,
    int OccupiedBeds,
    double OccupancyPercentage
);

public record BuildingDto(
    Guid Id,
    Guid HostelId,
    string Name,
    string Code,
    int TotalFloors,
    bool IsActive,
    int TotalRooms,
    int TotalBeds,
    int OccupiedBeds,
    int AvailableBeds,
    int MaintenanceBeds,
    double OccupancyPercentage,
    string BuildingType = "HOSTEL",
    bool HasMess = true,
    string? PhotoUrl = null,
    List<string>? RoomPhotos = null,
    string? WardenName = null,
    string? WardenPhone = null,
    string? WardenEmail = null,
    int TotalBlocks = 1
);

public record FloorDto(
    Guid Id,
    Guid BuildingId,
    int FloorNumber,
    string FloorName,
    int TotalRooms,
    int TotalBeds,
    int OccupiedBeds
);

public record RoomDto(
    Guid Id,
    Guid FloorId,
    string RoomNumber,
    int Capacity,
    string RoomType,
    decimal MonthlyRent,
    string Status,
    int OccupiedBedsCount,
    List<BedDto> Beds
);

public record BedDto(
    Guid Id,
    Guid RoomId,
    string BedCode,
    string BedNumber,
    string Status,
    Guid? CurrentStudentId,
    string? CurrentStudentName,
    string? CurrentStudentRollNumber
);

public record BuildingMapDto(
    Guid BuildingId,
    string BuildingName,
    string BuildingCode,
    OccupancyStatsDto Stats,
    List<FloorMapDto> Floors
);

public record FloorMapDto(
    Guid FloorId,
    int FloorNumber,
    string FloorName,
    List<RoomMapDto> Rooms
);

public record RoomMapDto(
    Guid RoomId,
    string RoomNumber,
    int Capacity,
    string RoomType,
    decimal MonthlyRent,
    string Status, // AVAILABLE, PARTIALLY_OCCUPIED, FULLY_OCCUPIED, MAINTENANCE
    List<BedDto> Beds
);

public record OccupancyStatsDto(
    int TotalRooms,
    int TotalBeds,
    int OccupiedBeds,
    int AvailableBeds,
    int MaintenanceBeds,
    int BlockedBeds,
    double OccupancyPercentage
);

public record CreateHostelDto(string Name, string Address, string ContactPhone, string ContactEmail);
public record CreateBuildingDto(
    Guid? HostelId,
    string Name,
    string Code,
    int TotalFloors,
    string BuildingType = "HOSTEL",
    bool HasMess = true,
    int RoomsPerFloor = 6,
    int BedsPerRoom = 2,
    decimal MonthlyRent = 180000m,
    string RoomType = "AC_DOUBLE",
    string? PhotoUrl = null
);
public record UpdateBuildingDto(
    string Name,
    string? PhotoUrl = null,
    bool RemovePhoto = false,
    List<string>? RoomPhotos = null,
    string? WardenName = null,
    string? WardenPhone = null,
    string? WardenEmail = null,
    int TotalBlocks = 1
);
public record UpdateBuildingCapacityDto(
    int TotalFloors,
    int RoomsPerFloor,
    int BedsPerRoom,
    int TotalBlocks = 1
);
public record CreateFloorDto(Guid BuildingId, int FloorNumber, string FloorName);
public record CreateRoomDto(Guid FloorId, string RoomNumber, int Capacity, string RoomType, decimal MonthlyRent);
public record CreateBedDto(Guid RoomId, string BedNumber);
public record UpdateBedStatusDto(string Status);
