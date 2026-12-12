using System;
using HostelManagement.Domain.Common;
using HostelManagement.Domain.Enums;

namespace HostelManagement.Domain.Entities;

public class Announcement : BaseEntity
{
    public Guid? BuildingId { get; set; } // null = Global across all buildings
    public Building? Building { get; set; }

    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public AnnouncementTarget TargetRole { get; set; } = AnnouncementTarget.ALL;

    public Guid CreatedByUserId { get; set; }
}
