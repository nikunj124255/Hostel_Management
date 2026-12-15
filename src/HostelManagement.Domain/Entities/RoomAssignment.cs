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

    public string SessionLabel { get; set; } = "2026-2027";
    public DateTime ContractStartDate { get; set; } = new DateTime(2026, 8, 1, 0, 0, 0, DateTimeKind.Utc);
    public DateTime ContractEndDate { get; set; } = new DateTime(2027, 5, 31, 23, 59, 59, DateTimeKind.Utc);

    public Guid AssignedByUserId { get; set; }
}
