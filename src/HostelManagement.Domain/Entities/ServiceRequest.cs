using System;
using HostelManagement.Domain.Common;
using HostelManagement.Domain.Enums;

namespace HostelManagement.Domain.Entities;

public class ServiceRequest : BaseEntity
{
    public Guid StudentId { get; set; }
    public Student Student { get; set; } = null!;

    public Guid BuildingId { get; set; }
    public Building Building { get; set; } = null!;

    public Guid RoomId { get; set; }
    public Room Room { get; set; } = null!;

    public ServiceCategory Category { get; set; }
    public ServicePriority Priority { get; set; } = ServicePriority.MEDIUM;
    public RequestStatus Status { get; set; } = RequestStatus.SUBMITTED;

    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? AttachmentUrl { get; set; }

    public Guid? AssignedToUserId { get; set; }
    public string? ResolutionNotes { get; set; }
    public DateTime? ResolvedAt { get; set; }
}
