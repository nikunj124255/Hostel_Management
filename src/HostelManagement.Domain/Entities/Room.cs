using System;
using System.Collections.Generic;
using HostelManagement.Domain.Common;
using HostelManagement.Domain.Enums;

namespace HostelManagement.Domain.Entities;

public class Room : BaseEntity
{
    public Guid FloorId { get; set; }
    public Floor Floor { get; set; } = null!;

    public string RoomNumber { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public RoomType RoomType { get; set; } = RoomType.AC_DOUBLE;
    public decimal MonthlyRent { get; set; }
    public RoomStatus Status { get; set; } = RoomStatus.AVAILABLE;

    public ICollection<Bed> Beds { get; set; } = new List<Bed>();
}
