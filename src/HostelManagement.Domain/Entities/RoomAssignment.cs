using System;
using HostelManagement.Domain.Common;
using HostelManagement.Domain.Enums;

namespace HostelManagement.Domain.Entities;

public class RoomAssignment : BaseEntity
{
    public Guid BedId { get; set; }
    public Bed Bed { get; set; } = null!;

    public Guid StudentId { get; set; }
    public Student Student { get; set; } = null!;

    public DateTime AssignedDate { get; set; } = DateTime.UtcNow;
    public DateTime? VacatedDate { get; set; }

    public decimal MonthlyRentAmount { get; set; }
    public AssignmentType AssignmentType { get; set; } = AssignmentType.INITIAL;
    public string Remarks { get; set; } = string.Empty;

    public Guid AssignedByUserId { get; set; }
}
