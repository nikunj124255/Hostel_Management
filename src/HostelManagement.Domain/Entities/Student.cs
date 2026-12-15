using System;
using System.Collections.Generic;
using HostelManagement.Domain.Common;
using HostelManagement.Domain.Enums;

namespace HostelManagement.Domain.Entities;

public class Student : BaseEntity
{
    public Guid UserId { get; set; }
    public string RollNumber { get; set; } = string.Empty;
    public string EmergencyContactName { get; set; } = string.Empty;
    public string EmergencyContactPhone { get; set; } = string.Empty;
    public string GuardianPhone { get; set; } = string.Empty;
    public string BloodGroup { get; set; } = string.Empty;
    public DateTime? DateOfBirth { get; set; }
    public string FatherName { get; set; } = string.Empty;
    public string FatherPhone { get; set; } = string.Empty;
    public string MotherName { get; set; } = string.Empty;
    public string MotherPhone { get; set; } = string.Empty;
    public string? PhotoUrl { get; set; }
    public string CollegeName { get; set; } = string.Empty;
    public string Course { get; set; } = string.Empty;
    public DateTime AdmissionDate { get; set; } = DateTime.UtcNow;
    public StudentStatus Status { get; set; } = StudentStatus.ACTIVE;
    public string PortalPassword { get; set; } = "Student@123456";
    public string PortalRequestStatus { get; set; } = "APPROVED";
    public DateTime? PortalRequestedAt { get; set; }

    public Guid? AssignedBedId { get; set; }
    public Bed? AssignedBed { get; set; }

    public ICollection<RoomAssignment> Assignments { get; set; } = new List<RoomAssignment>();
    public ICollection<RentInvoice> Invoices { get; set; } = new List<RentInvoice>();
}
