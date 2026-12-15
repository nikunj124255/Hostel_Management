using System;
using System.Collections.Generic;

namespace HostelManagement.Application.DTOs.Auth;

public record LoginRequestDto(string Email, string Password);

public record RefreshTokenRequestDto(string AccessToken, string RefreshToken);

public record AuthResponseDto(
    string AccessToken,
    string RefreshToken,
    int ExpiresInSeconds,
    UserProfileDto User
);

public record UserProfileDto(
    Guid UserId,
    string Email,
    string FirstName,
    string LastName,
    string Role,
    List<Guid> AssignedBuildingIds
);

public record RegisterUserDto(
    string Email,
    string Password,
    string FirstName,
    string LastName,
    string Role,
    string? RollNumber,
    List<Guid>? AssignedBuildingIds,
    string? PhoneNumber = null
);
