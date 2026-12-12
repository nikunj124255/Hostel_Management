using System;
using System.Collections.Generic;
using System.Security.Claims;

namespace HostelManagement.Application.Common.Interfaces;

public interface IJwtTokenService
{
    (string Token, string JwtId, DateTime ExpiresAt) GenerateAccessToken(
        Guid userId,
        string email,
        string role,
        IEnumerable<Guid> assignedBuildingIds);

    (string RawToken, string TokenHash) GenerateRefreshToken();

    ClaimsPrincipal? GetPrincipalFromExpiredToken(string token);

    string HashToken(string token);
}
