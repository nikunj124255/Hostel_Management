using System;
using System.Threading.Tasks;
using HostelManagement.Application.DTOs.Auth;

namespace HostelManagement.Application.Common.Interfaces;

public interface IAuthService
{
    Task<AuthResponseDto> LoginAsync(LoginRequestDto request);
    Task<AuthResponseDto> RefreshTokenAsync(RefreshTokenRequestDto request);
    Task LogoutAsync(Guid userId, string rawRefreshToken);
    Task RevokeUserTokensAsync(Guid userId);
    Task<UserProfileDto> GetCurrentUserProfileAsync(Guid userId);
    Task<UserProfileDto> RegisterUserAsync(RegisterUserDto request);
}
