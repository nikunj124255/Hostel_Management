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

        if (dto.WardenName != null)
        {
            building.WardenName = string.IsNullOrWhiteSpace(dto.WardenName) ? null : dto.WardenName.Trim();
        }

        if (dto.WardenPhone != null)
        {
            building.WardenPhone = string.IsNullOrWhiteSpace(dto.WardenPhone) ? null : dto.WardenPhone.Trim();
        }

        if (dto.WardenEmail != null)
        {
            building.WardenEmail = string.IsNullOrWhiteSpace(dto.WardenEmail) ? null : dto.WardenEmail.Trim();
        }

        await _dbContext.SaveChangesAsync();
        return MapToBuildingDto(building);
    }

    public async Task<BuildingDto> UpdateBuildingCapacityAsync(Guid buildingId, UpdateBuildingCapacityDto dto)
    {
        if (dto.TotalFloors < 1 || dto.TotalFloors > 20)
            throw new ArgumentException("Floors must be between 1 and 20.");
        if (dto.RoomsPerFloor < 1 || dto.RoomsPerFloor > 50)
            throw new ArgumentException("Rooms per floor must be between 1 and 50.");
        if (dto.BedsPerRoom < 1 || dto.BedsPerRoom > 6)
            throw new ArgumentException("Beds per room must be between 1 and 6.");

        var building = await _dbContext.Buildings
            .Include(b => b.Floors)
                .ThenInclude(f => f.Rooms)
                    .ThenInclude(r => r.Beds)
            .FirstOrDefaultAsync(b => b.Id == buildingId);

        if (building == null)
            throw new KeyNotFoundException("Building not found.");

        bool isMainBoysHostel = string.Equals(building.Code, "BOYS-B01", StringComparison.OrdinalIgnoreCase);
        int targetBlocks = isMainBoysHostel ? Math.Clamp(dto.TotalBlocks, 1, 4) : 1;

        var allExistingBeds = building.Floors.SelectMany(f => f.Rooms).SelectMany(r => r.Beds).ToList();
        if (allExistingBeds.Any(b => b.Status == BedStatus.OCCUPIED || b.CurrentStudentId != null))
        {
            throw new InvalidOperationException("Cannot restructure building capacity while students are currently assigned to beds in this building. Vacate beds first.");
        }

        // Preserve default room rent from existing rooms if any
        decimal defaultRent = building.Floors
            .SelectMany(f => f.Rooms)
            .Select(r => r.MonthlyRent)
            .FirstOrDefault(r => r > 0);
        if (defaultRent <= 0) defaultRent = 180000m;

        // Clear unoccupied beds, rooms, and floors cleanly
        var existingRooms = building.Floors.SelectMany(f => f.Rooms).ToList();
        if (allExistingBeds.Count > 0)
            _dbContext.Beds.RemoveRange(allExistingBeds);
        if (existingRooms.Count > 0)
            _dbContext.Rooms.RemoveRange(existingRooms);
        if (building.Floors.Count > 0)
            _dbContext.Floors.RemoveRange(building.Floors);

        building.TotalFloors = dto.TotalFloors;
        building.TotalBlocks = targetBlocks;

        string[] blockNames = { "A", "B", "C", "D" };
        var roomType = dto.BedsPerRoom == 1
            ? RoomType.AC_SINGLE
            : dto.BedsPerRoom >= 3
            ? RoomType.NON_AC_TRIPLE
            : RoomType.NON_AC_DOUBLE;

        for (int fNum = 1; fNum <= dto.TotalFloors; fNum++)
        {
            var floor = new Floor
            {
                BuildingId = building.Id,
                FloorNumber = fNum,
                FloorName = $"Floor {fNum}",
                CreatedAt = DateTime.UtcNow
            };
            _dbContext.Floors.Add(floor);

            for (int bIdx = 0; bIdx < targetBlocks; bIdx++)
            {
                var blockPrefix = targetBlocks > 1 ? $"{blockNames[bIdx]}-" : "";
                var blockCodeSuffix = targetBlocks > 1 ? blockNames[bIdx] : "";

                for (int rIdx = 1; rIdx <= dto.RoomsPerFloor; rIdx++)
                {
                    var numericRoom = $"{fNum}{rIdx:D2}";
                    var roomNumber = $"{blockPrefix}{numericRoom}";
                    var room = new Room
                    {
                        FloorId = floor.Id,
                        RoomNumber = roomNumber,
                        Capacity = dto.BedsPerRoom,
                        RoomType = roomType,
                        MonthlyRent = defaultRent,
                        Status = RoomStatus.AVAILABLE,
                        CreatedAt = DateTime.UtcNow
                    };
                    _dbContext.Rooms.Add(room);

                    for (int bedIdx = 0; bedIdx < dto.BedsPerRoom; bedIdx++)
                    {
                        var bedLetter = ((char)('A' + bedIdx)).ToString();
                        var bedCode = $"{building.Code}-{fNum:D2}-{blockCodeSuffix}{numericRoom}-{bedLetter}";
                        _dbContext.Beds.Add(new Bed
                        {
                            RoomId = room.Id,
                            BedNumber = $"Bed {bedLetter}",
                            BedCode = bedCode,
                            Status = BedStatus.AVAILABLE,
                            CreatedAt = DateTime.UtcNow
                        });
                    }
                }
            }
        }

        await _dbContext.SaveChangesAsync();

        var updated = await _dbContext.Buildings
            .Include(b => b.Floors)
                .ThenInclude(f => f.Rooms)
                    .ThenInclude(r => r.Beds)
            .FirstAsync(b => b.Id == buildingId);

        return MapToBuildingDto(updated);
    }

    public async Task DeleteBuildingAsync(Guid buildingId)
    {
        var building = await _dbContext.Buildings
            .Include(b => b.Floors)
                .ThenInclude(f => f.Rooms)
                    .ThenInclude(r => r.Beds)
            .Include(b => b.SupervisorAssignments)
            .FirstOrDefaultAsync(b => b.Id == buildingId);

        if (building == null)
            throw new KeyNotFoundException("Building not found.");

        var allBeds = building.Floors.SelectMany(f => f.Rooms).SelectMany(r => r.Beds).ToList();
        if (allBeds.Any(b => b.Status == BedStatus.OCCUPIED || b.CurrentStudentId != null))
        {
            throw new InvalidOperationException("Cannot delete building while students are assigned to its beds. Vacate students first.");
        }

        var allRooms = building.Floors.SelectMany(f => f.Rooms).ToList();
        if (allBeds.Count > 0)
            _dbContext.Beds.RemoveRange(allBeds);
        if (allRooms.Count > 0)
            _dbContext.Rooms.RemoveRange(allRooms);
        if (building.Floors.Count > 0)
            _dbContext.Floors.RemoveRange(building.Floors);
        if (building.SupervisorAssignments.Count > 0)
            _dbContext.SupervisorBuildings.RemoveRange(building.SupervisorAssignments);

        _dbContext.Buildings.Remove(building);
        await _dbContext.SaveChangesAsync();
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

        var assignedWardenName = building.WardenName;
        var assignedWardenPhone = building.WardenPhone;
        var assignedWardenEmail = building.WardenEmail;
        if (string.IsNullOrWhiteSpace(assignedWardenName))
        {
            var wardenLink = _dbContext.SupervisorBuildings
                .Where(sb => sb.BuildingId == building.Id)
                .Join(_dbContext.Users, sb => sb.SupervisorUserId, u => u.Id, (sb, u) => u)
                .FirstOrDefault(u => u.UserRole == Domain.Enums.UserRole.WARDEN && u.IsActive);
            if (wardenLink != null)
            {
                assignedWardenName = $"{wardenLink.FirstName} {wardenLink.LastName}".Trim();
                assignedWardenPhone ??= wardenLink.PhoneNumber;
                assignedWardenEmail ??= wardenLink.Email;
            }
        }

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
            building.RoomPhotos,
            assignedWardenName,
            assignedWardenPhone,
            assignedWardenEmail,
            building.TotalBlocks > 0 ? building.TotalBlocks : 1
        );
    }
}
