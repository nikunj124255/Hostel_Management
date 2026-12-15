using System;
using System.Collections.Generic;
using HostelManagement.Domain.Common;

namespace HostelManagement.Domain.Entities;

public class Building : BaseEntity
{
    public Guid HostelId { get; set; }
    public Hostel Hostel { get; set; } = null!;

    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public int TotalFloors { get; set; }
    public string BuildingType { get; set; } = "HOSTEL"; // HOSTEL, PG, FLAT
    public bool HasMess { get; set; } = true;
    public bool IsActive { get; set; } = true;
    public string? PhotoUrl { get; set; }
    public List<string> RoomPhotos { get; set; } = new();
    public string? WardenName { get; set; }
    public string? WardenPhone { get; set; }
    public string? WardenEmail { get; set; }
    public int TotalBlocks { get; set; } = 1;

    public ICollection<Floor> Floors { get; set; } = new List<Floor>();
    public ICollection<SupervisorBuilding> SupervisorAssignments { get; set; } = new List<SupervisorBuilding>();
}
