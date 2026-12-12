using System;

namespace HostelManagement.Application.DTOs.ServiceRequests;

public record ServiceRequestDto(
    Guid Id,
    Guid StudentId,
    string StudentName,
    string RollNumber,
    Guid BuildingId,
    string BuildingName,
    Guid RoomId,
    string RoomNumber,
    string Category,
    string Priority,
    string Status,
    string Title,
    string Description,
    string? AttachmentUrl,
    Guid? AssignedToUserId,
    string? ResolutionNotes,
    DateTime CreatedAt,
    DateTime? ResolvedAt
);

public record CreateServiceRequestDto(
    string Category,
    string Priority,
    string Title,
    string Description,
    string? AttachmentUrl
);

public record UpdateServiceRequestStatusDto(
    string Status,
    Guid? AssignedToUserId,
    string? ResolutionNotes
);
