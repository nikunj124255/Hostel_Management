using System;
using System.Collections.Generic;
using HostelManagement.Domain.Common;
using HostelManagement.Domain.Enums;

namespace HostelManagement.Domain.Entities;

public class Bed : BaseEntity
{
    public Guid RoomId { get; set; }
    public Room Room { get; set; } = null!;

    public string BedCode { get; set; } = string.Empty; // e.g. A-01-101-A
    public string BedNumber { get; set; } = string.Empty; // e.g. Bed A
    public BedStatus Status { get; set; } = BedStatus.AVAILABLE;

    public Guid? CurrentStudentId { get; set; }
    public Student? CurrentStudent { get; set; }

    public uint RowVersion { get; set; } // Concurrency token for PostgreSQL xmin

    public ICollection<RoomAssignment> Assignments { get; set; } = new List<RoomAssignment>();
}
