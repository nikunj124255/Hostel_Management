using System;
using System.Collections.Generic;
using HostelManagement.Domain.Common;

namespace HostelManagement.Domain.Entities;

public class Floor : BaseEntity
{
    public Guid BuildingId { get; set; }
    public Building Building { get; set; } = null!;

    public int FloorNumber { get; set; }
    public string FloorName { get; set; } = string.Empty;

    public ICollection<Room> Rooms { get; set; } = new List<Room>();
}
