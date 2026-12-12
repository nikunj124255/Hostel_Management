using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using HostelManagement.Domain.Entities;

namespace HostelManagement.Application.Common.Interfaces;

public record RoomAssignmentDto(
    Guid Id,
    Guid BedId,
    string BedCode,
    Guid StudentId,
    string StudentName,
    DateTime AssignedDate,
    DateTime? VacatedDate,
    decimal MonthlyRentAmount,
    string AssignmentType,
    string Remarks,
    string? StudentCode = null
);

public record StudentSummaryDto(
    Guid Id,
    string StudentCode,
    string FullName,
    string Email,
    Guid? AssignedBedId,
    string? AssignedBedCode,
    string? Phone = null,
    DateTime? DateOfBirth = null,
    string? BloodGroup = null,
    string? FatherName = null,
    string? FatherPhone = null,
    string? MotherName = null,
    string? MotherPhone = null,
    string? PhotoUrl = null
);

public record AssignBedRequestDto(
    Guid BedId,
    Guid? StudentId,
    decimal MonthlyRentAmount,
    string? Remarks,
    string? StudentName = null,
    string? StudentEmail = null,
    string? StudentPhone = null,
    string? Course = null,
    DateTime? DateOfBirth = null,
    string? BloodGroup = null,
    string? FatherName = null,
    string? FatherPhone = null,
    string? MotherName = null,
    string? MotherPhone = null,
    string? PhotoUrl = null
);
public record UpdateStudentPhotoDto(string? PhotoUrl, bool RemovePhoto = false);
public record TransferBedRequestDto(Guid StudentId, Guid NewBedId, string Remarks);
public record VacateBedRequestDto(Guid StudentId, string Remarks);

public interface IBedAllocationService
{
    Task<RoomAssignmentDto> AssignBedAsync(AssignBedRequestDto request, Guid assignedByUserId);
    Task<RoomAssignmentDto> TransferBedAsync(TransferBedRequestDto request, Guid processedByUserId);
    Task VacateBedAsync(VacateBedRequestDto request, Guid processedByUserId);
    Task<List<RoomAssignmentDto>> GetStudentAssignmentHistoryAsync(Guid studentId);
    Task<List<StudentSummaryDto>> GetStudentsAsync();
    Task<StudentSummaryDto> UpdateStudentPhotoAsync(Guid studentId, UpdateStudentPhotoDto dto);
}
