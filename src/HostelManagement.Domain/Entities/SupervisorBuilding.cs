using System;
using HostelManagement.Domain.Common;

namespace HostelManagement.Domain.Entities;

public class SupervisorBuilding : BaseEntity
{
    public Guid SupervisorUserId { get; set; }
    public Guid BuildingId { get; set; }
    public Building Building { get; set; } = null!;

    public DateTime AssignedAt { get; set; } = DateTime.UtcNow;
}
