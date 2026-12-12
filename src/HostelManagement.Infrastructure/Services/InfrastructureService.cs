using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using HostelManagement.Application.Common.Interfaces;
using HostelManagement.Application.DTOs.Infrastructure;
using HostelManagement.Domain.Entities;
using HostelManagement.Domain.Enums;
using HostelManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace HostelManagement.Infrastructure.Services;

public class InfrastructureService : IInfrastructureService
{
    private readonly ApplicationDbContext _dbContext;

    public InfrastructureService(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<List<HostelDto>> GetAllHostelsAsync()
    {
        var hostels = await _dbContext.Hostels
            .Include(h => h.Buildings)
                .ThenInclude(b => b.Floors)
                    .ThenInclude(f => f.Rooms)
                        .ThenInclude(r => r.Beds)
            .ToListAsync();

        return hostels.Select(MapToHostelDto).ToList();
    }

    public async Task<HostelDto> GetHostelByIdAsync(Guid hostelId)
    {
        var hostel = await _dbContext.Hostels
            .Include(h => h.Buildings)
                .ThenInclude(b => b.Floors)
                    .ThenInclude(f => f.Rooms)
                        .ThenInclude(r => r.Beds)
            .FirstOrDefaultAsync(h => h.Id == hostelId);

        if (hostel == null)
            throw new KeyNotFoundException($"Hostel with ID {hostelId} not found");

        return MapToHostelDto(hostel);
    }

    public async Task<HostelDto> CreateHostelAsync(CreateHostelDto dto)
    {
        var hostel = new Hostel
        {
            Name = dto.Name,
            Address = dto.Address,
            ContactPhone = dto.ContactPhone,
            ContactEmail = dto.ContactEmail,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.Hostels.Add(hostel);
        await _dbContext.SaveChangesAsync();

        return MapToHostelDto(hostel);
    }

    public async Task<List<BuildingDto>> GetAllBuildingsAsync()
    {
        var buildings = await _dbContext.Buildings
            .Include(b => b.Floors)
                .ThenInclude(f => f.Rooms)
                    .ThenInclude(r => r.Beds)
            .OrderBy(b => b.Code)
            .ToListAsync();

        return buildings.Select(MapToBuildingDto).ToList();
    }

    public async Task<List<BuildingDto>> GetBuildingsByHostelIdAsync(Guid hostelId)
    {
        var buildings = await _dbContext.Buildings
            .Include(b => b.Floors)
                .ThenInclude(f => f.Rooms)
                    .ThenInclude(r => r.Beds)
            .Where(b => b.HostelId == hostelId)
            .ToListAsync();

        return buildings.Select(MapToBuildingDto).ToList();
    }

    public async Task<BuildingDto> GetBuildingByIdAsync(Guid buildingId)
    {
        var building = await _dbContext.Buildings
            .Include(b => b.Floors)
                .ThenInclude(f => f.Rooms)
                    .ThenInclude(r => r.Beds)
            .FirstOrDefaultAsync(b => b.Id == buildingId);

        if (building == null)
            throw new KeyNotFoundException($"Building with ID {buildingId} not found");

        return MapToBuildingDto(building);
    }

    public async Task<BuildingDto> CreateBuildingAsync(CreateBuildingDto dto)
    {
        var hostelId = dto.HostelId;
        if (!hostelId.HasValue || hostelId.Value == Guid.Empty)
        {
            var firstHostel = await _dbContext.Hostels.FirstOrDefaultAsync();
            if (firstHostel == null)
                throw new InvalidOperationException("No hostel exists in the database.");
            hostelId = firstHostel.Id;
        }

        var normalizedCode = dto.Code.Trim().ToUpper();
        var exists = await _dbContext.Buildings.AnyAsync(b => b.Code == normalizedCode);
        if (exists)
            throw new InvalidOperationException($"A building with code '{normalizedCode}' already exists.");

        var normalizedType = (dto.BuildingType ?? "HOSTEL").Trim().ToUpper();
        if (normalizedType is not ("HOSTEL" or "PG" or "FLAT"))
            normalizedType = "HOSTEL";

        int floorsCount = Math.Clamp(dto.TotalFloors, 1, 20);
        int roomsPerFloor = Math.Clamp(dto.RoomsPerFloor, 1, 30);
        int bedsPerRoom = Math.Clamp(dto.BedsPerRoom, 1, 6);

        var parsedRoomType = Enum.TryParse<RoomType>(dto.RoomType, true, out var rt)
            ? rt
            : (bedsPerRoom == 1 ? RoomType.AC_SINGLE : RoomType.AC_DOUBLE);

        var building = new Building
        {
            HostelId = hostelId.Value,
            Name = dto.Name.Trim(),
            Code = normalizedCode,
            TotalFloors = floorsCount,
            BuildingType = normalizedType,
            HasMess = dto.HasMess,
            IsActive = true,
            PhotoUrl = dto.PhotoUrl,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.Buildings.Add(building);

        for (int f = 1; f <= floorsCount; f++)
        {
            var floor = new Floor
            {
                BuildingId = building.Id,
                FloorNumber = f,
                FloorName = $"Floor {f}",
                CreatedAt = DateTime.UtcNow
            };
            _dbContext.Floors.Add(floor);

            for (int r = 1; r <= roomsPerFloor; r++)
            {
                var roomNumber = $"{f}{r:D2}";
                var room = new Room
                {
                    FloorId = floor.Id,
                    RoomNumber = roomNumber,
                    Capacity = bedsPerRoom,
                    RoomType = parsedRoomType,
                    MonthlyRent = dto.MonthlyRent >= 0 ? dto.MonthlyRent : 8500m,
                    Status = RoomStatus.AVAILABLE,
                    CreatedAt = DateTime.UtcNow
                };
                _dbContext.Rooms.Add(room);

                for (int b = 0; b < bedsPerRoom; b++)
                {
                    var bedLetter = (char)('A' + b);
                    _dbContext.Beds.Add(new Bed
                    {
                        RoomId = room.Id,
                        BedCode = $"{normalizedCode}-{f:D2}-{roomNumber}-{bedLetter}",
                        BedNumber = $"Bed {bedLetter}",
                        Status = BedStatus.AVAILABLE,
                        CreatedAt = DateTime.UtcNow
                    });
                }
            }
        }

        await _dbContext.SaveChangesAsync();

        return await GetBuildingByIdAsync(building.Id);
    }

    public async Task<BuildingMapDto> GetBuildingMapAsync(Guid buildingId)
    {
        var building = await _dbContext.Buildings
            .Include(b => b.Floors)
                .ThenInclude(f => f.Rooms)
                    .ThenInclude(r => r.Beds)
                        .ThenInclude(bed => bed.CurrentStudent)
            .FirstOrDefaultAsync(b => b.Id == buildingId);

        if (building == null)
            throw new KeyNotFoundException($"Building with ID {buildingId} not found");

        var allBeds = building.Floors.SelectMany(f => f.Rooms).SelectMany(r => r.Beds).ToList();
        var allRooms = building.Floors.SelectMany(f => f.Rooms).ToList();

        int totalRooms = allRooms.Count;
        int totalBeds = allBeds.Count;
        int occupiedBeds = allBeds.Count(b => b.Status == BedStatus.OCCUPIED);
        int availableBeds = allBeds.Count(b => b.Status == BedStatus.AVAILABLE);
        int maintenanceBeds = allBeds.Count(b => b.Status == BedStatus.MAINTENANCE);
        int blockedBeds = allBeds.Count(b => b.Status == BedStatus.BLOCKED);

        double occupancyPercentage = totalBeds > 0 ? Math.Round((double)occupiedBeds / totalBeds * 100, 1) : 0.0;

        var stats = new OccupancyStatsDto(
            totalRooms,
            totalBeds,
            occupiedBeds,
            availableBeds,
            maintenanceBeds,
            blockedBeds,
            occupancyPercentage
        );

        // Map Floors
        var floorMapDtos = building.Floors
            .OrderBy(f => f.FloorNumber)
            .Select(f => new FloorMapDto(
                f.Id,
                f.FloorNumber,
                f.FloorName,
                f.Rooms.Select(r =>
                {
                    int roomBeds = r.Beds.Count;
                    int roomOccupied = r.Beds.Count(b => b.Status == BedStatus.OCCUPIED);

                    string roomStatus;
                    if (r.Status == RoomStatus.MAINTENANCE)
                        roomStatus = "MAINTENANCE";
                    else if (roomOccupied == 0)
                        roomStatus = "AVAILABLE";
                    else if (roomOccupied >= r.Capacity)
                        roomStatus = "FULLY_OCCUPIED";
                    else
                        roomStatus = "PARTIALLY_OCCUPIED";

                    var bedDtos = r.Beds.Select(b => new BedDto(
                        b.Id,
                        b.RoomId,
                        b.BedCode,
                        b.BedNumber,
                        b.Status.ToString(),
                        b.CurrentStudentId,
                        b.CurrentStudent != null ? $"{b.CurrentStudent.RollNumber}" : null,
                        b.CurrentStudent?.RollNumber
                    )).ToList();

                    return new RoomMapDto(
                        r.Id,
                        r.RoomNumber,
                        r.Capacity,
                        r.RoomType.ToString(),
                        r.MonthlyRent,
                        roomStatus,
                        bedDtos
                    );
                }).ToList()
            )).ToList();

        return new BuildingMapDto(
            building.Id,
            building.Name,
            building.Code,
            stats,
            floorMapDtos
        );
    }

    public async Task<RoomDto> CreateRoomAsync(CreateRoomDto dto)
    {
        var floor = await _dbContext.Floors
            .Include(f => f.Building)
            .FirstOrDefaultAsync(f => f.Id == dto.FloorId);

        if (floor == null)
            throw new KeyNotFoundException("Floor not found");

        Enum.TryParse<RoomType>(dto.RoomType, true, out var roomType);

        var room = new Room
        {
            FloorId = dto.FloorId,
            RoomNumber = dto.RoomNumber,
            Capacity = dto.Capacity,
            RoomType = roomType,
            MonthlyRent = dto.MonthlyRent,
            Status = RoomStatus.AVAILABLE,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.Rooms.Add(room);
        await _dbContext.SaveChangesAsync();

        // Automatically create beds for room capacity e.g. Bed A, Bed B
        for (int i = 0; i < dto.Capacity; i++)
        {
            char bedLetter = (char)('A' + i);
            var bedCode = $"{floor.Building.Code}-{floor.FloorNumber:D2}-{dto.RoomNumber}-{bedLetter}";

            _dbContext.Beds.Add(new Bed
            {
                RoomId = room.Id,
                BedCode = bedCode,
                BedNumber = $"Bed {bedLetter}",
                Status = BedStatus.AVAILABLE,
                CreatedAt = DateTime.UtcNow
            });
        }
        await _dbContext.SaveChangesAsync();

        return await GetRoomDtoAsync(room.Id);
    }

    public async Task<BedDto> CreateBedAsync(CreateBedDto dto)
    {
        var room = await _dbContext.Rooms
            .Include(r => r.Floor)
                .ThenInclude(f => f.Building)
            .FirstOrDefaultAsync(r => r.Id == dto.RoomId);

        if (room == null)
            throw new KeyNotFoundException("Room not found");

        var bedCode = $"{room.Floor.Building.Code}-{room.Floor.FloorNumber:D2}-{room.RoomNumber}-{dto.BedNumber.Replace("Bed ", "")}";

        var bed = new Bed
        {
            RoomId = dto.RoomId,
            BedCode = bedCode,
            BedNumber = dto.BedNumber,
            Status = BedStatus.AVAILABLE,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.Beds.Add(bed);
        await _dbContext.SaveChangesAsync();

        return new BedDto(bed.Id, bed.RoomId, bed.BedCode, bed.BedNumber, bed.Status.ToString(), null, null, null);
    }

    public async Task<BedDto> UpdateBedStatusAsync(Guid bedId, UpdateBedStatusDto dto)
    {
        var bed = await _dbContext.Beds.FirstOrDefaultAsync(b => b.Id == bedId);
        if (bed == null)
            throw new KeyNotFoundException("Bed not found");

        if (Enum.TryParse<BedStatus>(dto.Status, true, out var newStatus))
        {
            if (newStatus == BedStatus.AVAILABLE && bed.CurrentStudentId != null)
            {
                throw new InvalidOperationException("Cannot mark an occupied bed as available without vacating the student first.");
            }

            bed.Status = newStatus;
            await _dbContext.SaveChangesAsync();
        }

        return new BedDto(bed.Id, bed.RoomId, bed.BedCode, bed.BedNumber, bed.Status.ToString(), bed.CurrentStudentId, null, null);
    }

    public async Task<OccupancyStatsDto> GetOverallOccupancyStatsAsync()
    {
        var beds = await _dbContext.Beds.ToListAsync();
        var totalRooms = await _dbContext.Rooms.CountAsync();

        int totalBeds = beds.Count;
        int occupiedBeds = beds.Count(b => b.Status == BedStatus.OCCUPIED);
        int availableBeds = beds.Count(b => b.Status == BedStatus.AVAILABLE);
        int maintenanceBeds = beds.Count(b => b.Status == BedStatus.MAINTENANCE);
        int blockedBeds = beds.Count(b => b.Status == BedStatus.BLOCKED);

        double percentage = totalBeds > 0 ? Math.Round((double)occupiedBeds / totalBeds * 100, 1) : 0.0;

        return new OccupancyStatsDto(totalRooms, totalBeds, occupiedBeds, availableBeds, maintenanceBeds, blockedBeds, percentage);
    }

    private async Task<RoomDto> GetRoomDtoAsync(Guid roomId)
    {
        var room = await _dbContext.Rooms
            .Include(r => r.Beds)
            .FirstOrDefaultAsync(r => r.Id == roomId);

        if (room == null)
            throw new KeyNotFoundException("Room not found");

        var bedDtos = room.Beds.Select(b => new BedDto(
            b.Id, b.RoomId, b.BedCode, b.BedNumber, b.Status.ToString(), b.CurrentStudentId, null, null
        )).ToList();

        return new RoomDto(
            room.Id,
            room.FloorId,
            room.RoomNumber,
            room.Capacity,
            room.RoomType.ToString(),
            room.MonthlyRent,
            room.Status.ToString(),
            room.Beds.Count(b => b.Status == BedStatus.OCCUPIED),
            bedDtos
        );
    }

    private HostelDto MapToHostelDto(Hostel hostel)
    {
        var allBeds = hostel.Buildings.SelectMany(b => b.Floors).SelectMany(f => f.Rooms).SelectMany(r => r.Beds).ToList();
        var allRooms = hostel.Buildings.SelectMany(b => b.Floors).SelectMany(f => f.Rooms).ToList();

        int totalBeds = allBeds.Count;
        int occupiedBeds = allBeds.Count(b => b.Status == BedStatus.OCCUPIED);
        double percentage = totalBeds > 0 ? Math.Round((double)occupiedBeds / totalBeds * 100, 1) : 0.0;

        return new HostelDto(
            hostel.Id,
            hostel.Name,
            hostel.Address,
            hostel.ContactPhone,
            hostel.ContactEmail,
            hostel.Buildings.Count,
            allRooms.Count,
            totalBeds,
            occupiedBeds,
            percentage
        );
    }

    public async Task<BuildingDto> UpdateBuildingAsync(Guid buildingId, UpdateBuildingDto dto)
    {
        var building = await _dbContext.Buildings
            .Include(b => b.Floors)
                .ThenInclude(f => f.Rooms)
                    .ThenInclude(r => r.Beds)
            .FirstOrDefaultAsync(b => b.Id == buildingId);

        if (building == null)
            throw new KeyNotFoundException("Building not found.");

        if (!string.IsNullOrWhiteSpace(dto.Name))
        {
            building.Name = dto.Name.Trim();
        }

        if (dto.RemovePhoto)
        {
            building.PhotoUrl = null;
        }
        else if (dto.PhotoUrl != null)
        {
            building.PhotoUrl = string.IsNullOrWhiteSpace(dto.PhotoUrl) ? null : dto.PhotoUrl.Trim();
        }

        if (dto.RoomPhotos != null)
        {
            building.RoomPhotos = dto.RoomPhotos.Where(p => !string.IsNullOrWhiteSpace(p)).ToList();
        }

        await _dbContext.SaveChangesAsync();
        return MapToBuildingDto(building);
    }

    private BuildingDto MapToBuildingDto(Building building)
    {
        var allBeds = building.Floors.SelectMany(f => f.Rooms).SelectMany(r => r.Beds).ToList();
        var allRooms = building.Floors.SelectMany(f => f.Rooms).ToList();

        int totalBeds = allBeds.Count;
        int occupiedBeds = allBeds.Count(b => b.Status == BedStatus.OCCUPIED);
        int availableBeds = allBeds.Count(b => b.Status == BedStatus.AVAILABLE);
        int maintenanceBeds = allBeds.Count(b => b.Status == BedStatus.MAINTENANCE);
        double percentage = totalBeds > 0 ? Math.Round((double)occupiedBeds / totalBeds * 100, 1) : 0.0;

        return new BuildingDto(
            building.Id,
            building.HostelId,
            building.Name,
            building.Code,
            building.TotalFloors,
            building.IsActive,
            allRooms.Count,
            totalBeds,
            occupiedBeds,
            availableBeds,
            maintenanceBeds,
            percentage,
            building.BuildingType,
            building.HasMess,
            building.PhotoUrl,
            building.RoomPhotos
        );
    }
}
