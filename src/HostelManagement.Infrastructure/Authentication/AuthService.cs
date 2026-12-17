using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using HostelManagement.Application.Common.Interfaces;
using HostelManagement.Application.Common.Models;
using HostelManagement.Application.DTOs.Auth;
using HostelManagement.Domain.Entities;
using HostelManagement.Domain.Enums;
using HostelManagement.Infrastructure.Identity;
using HostelManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace HostelManagement.Infrastructure.Authentication;

public class AuthService : IAuthService
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly RoleManager<IdentityRole<Guid>> _roleManager;
    private readonly ApplicationDbContext _dbContext;
    private readonly IJwtTokenService _jwtTokenService;
    private readonly JwtSettings _jwtSettings;

    public AuthService(
        UserManager<ApplicationUser> userManager,
        RoleManager<IdentityRole<Guid>> roleManager,
        ApplicationDbContext dbContext,
        IJwtTokenService jwtTokenService,
        IOptions<JwtSettings> jwtSettings)
    {
        _userManager = userManager;
        _roleManager = roleManager;
        _dbContext = dbContext;
        _jwtTokenService = jwtTokenService;
        _jwtSettings = jwtSettings.Value;
    }

    public async Task<AuthResponseDto> LoginAsync(LoginRequestDto request)
    {
        var identifier = (request.Email ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(identifier))
        {
            throw new UnauthorizedAccessException("Email or Student ID is required");
        }

        var user = await _userManager.FindByEmailAsync(identifier);
        if (user == null)
        {
            // Allow students to log in using their GV Student ID (e.g. GV-BOYS-B03-102-A)
            var studentByCode = await _dbContext.Students
                .FirstOrDefaultAsync(s => s.RollNumber.ToUpper() == identifier.ToUpperInvariant());
            if (studentByCode != null)
            {
                user = await _userManager.FindByIdAsync(studentByCode.UserId.ToString());
            }
        }

        if (user == null)
        {
            throw new UnauthorizedAccessException("Invalid email/ID or password");
        }

        if (user.UserRole == UserRole.STUDENT)
        {
            var student = await _dbContext.Students.FirstOrDefaultAsync(s => s.UserId == user.Id);
            if (student == null || !string.Equals(student.PortalRequestStatus, "APPROVED", StringComparison.OrdinalIgnoreCase))
            {
                throw new UnauthorizedAccessException("Student Portal access is pending Admin approval or declined.");
            }
            if (!user.IsActive)
            {
                throw new UnauthorizedAccessException("Student Portal access is currently turned off by Admin.");
            }
        }
        else if (!user.IsActive)
        {
            throw new UnauthorizedAccessException("Account is disabled. Please contact Administrator.");
        }

        var isPasswordValid = await _userManager.CheckPasswordAsync(user, request.Password);
        if (!isPasswordValid)
        {
            throw new UnauthorizedAccessException("Invalid email/ID or password");
        }

        user.LastLoginAt = DateTime.UtcNow;
        await _userManager.UpdateAsync(user);

        return await GenerateAuthResponseAsync(user);
    }

    public async Task<AuthResponseDto> RefreshTokenAsync(RefreshTokenRequestDto request)
    {
        var principal = _jwtTokenService.GetPrincipalFromExpiredToken(request.AccessToken);
        if (principal == null)
        {
            throw new UnauthorizedAccessException("Invalid access token");
        }

        var userIdClaim = principal.FindFirst("userId")?.Value ?? principal.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim) || !Guid.TryParse(userIdClaim, out var userId))
        {
            throw new UnauthorizedAccessException("Invalid token claims");
        }

        var user = await _userManager.FindByIdAsync(userId.ToString());
        if (user == null || !user.IsActive)
        {
            throw new UnauthorizedAccessException("User not active or found");
        }

        var incomingHash = _jwtTokenService.HashToken(request.RefreshToken);
        var storedToken = await _dbContext.RefreshTokens
            .FirstOrDefaultAsync(t => t.TokenHash == incomingHash && t.UserId == userId);

        if (storedToken == null)
        {
            throw new UnauthorizedAccessException("Invalid refresh token");
        }

        // Security check: Refresh Token Reuse Detection
        if (storedToken.IsUsed || storedToken.IsRevoked)
        {
            // Revoke all tokens for user on compromise detection
            await RevokeUserTokensAsync(userId);
            throw new UnauthorizedAccessException("Security violation: Refresh token already used or revoked");
        }

        if (storedToken.ExpiresAt < DateTime.UtcNow)
        {
            storedToken.IsRevoked = true;
            await _dbContext.SaveChangesAsync();
            throw new UnauthorizedAccessException("Refresh token expired");
        }

        // Rotate Token
        storedToken.IsUsed = true;
        var (newRawRefresh, newHashRefresh) = _jwtTokenService.GenerateRefreshToken();
        storedToken.ReplacedByTokenHash = newHashRefresh;

        var roles = await _userManager.GetRolesAsync(user);
        var roleName = roles.FirstOrDefault() ?? user.UserRole.ToString();
        var assignedBuildingIds = await GetAssignedBuildingIdsAsync(user.Id);

        var (newAccessToken, newJwtId, expiresAt) = _jwtTokenService.GenerateAccessToken(
            user.Id, user.Email!, roleName, assignedBuildingIds);

        var newRefreshTokenEntity = new RefreshToken
        {
            UserId = user.Id,
            TokenHash = newHashRefresh,
            JwtId = newJwtId,
            IsUsed = false,
            IsRevoked = false,
            ExpiresAt = DateTime.UtcNow.AddDays(_jwtSettings.RefreshTokenExpirationDays)
        };

        _dbContext.RefreshTokens.Add(newRefreshTokenEntity);
        await _dbContext.SaveChangesAsync();

        var userProfile = new UserProfileDto(
            user.Id,
            user.Email!,
            user.FirstName,
            user.LastName,
            roleName,
            assignedBuildingIds
        );

        return new AuthResponseDto(
            newAccessToken,
            newRawRefresh,
            _jwtSettings.AccessTokenExpirationMinutes * 60,
            userProfile
        );
    }

    public async Task LogoutAsync(Guid userId, string rawRefreshToken)
    {
        var hash = _jwtTokenService.HashToken(rawRefreshToken);
        var token = await _dbContext.RefreshTokens
            .FirstOrDefaultAsync(t => t.UserId == userId && t.TokenHash == hash);

        if (token != null)
        {
            token.IsRevoked = true;
            await _dbContext.SaveChangesAsync();
        }
    }

    public async Task RevokeUserTokensAsync(Guid userId)
    {
        var tokens = await _dbContext.RefreshTokens
            .Where(t => t.UserId == userId && !t.IsRevoked)
            .ToListAsync();

        foreach (var token in tokens)
        {
            token.IsRevoked = true;
        }

        await _dbContext.SaveChangesAsync();
    }

    public async Task<UserProfileDto> GetCurrentUserProfileAsync(Guid userId)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString());
        if (user == null)
        {
            throw new KeyNotFoundException("User not found");
        }

        var roles = await _userManager.GetRolesAsync(user);
        var roleName = roles.FirstOrDefault() ?? user.UserRole.ToString();
        var assignedBuildingIds = await GetAssignedBuildingIdsAsync(user.Id);

        return new UserProfileDto(
            user.Id,
            user.Email!,
            user.FirstName,
            user.LastName,
            roleName,
            assignedBuildingIds
        );
    }

    public async Task<UserProfileDto> RegisterUserAsync(RegisterUserDto request)
    {
        var existingUser = await _userManager.FindByEmailAsync(request.Email);
        if (existingUser != null)
        {
            throw new InvalidOperationException("Email is already registered");
        }

        if (!Enum.TryParse<UserRole>(request.Role, true, out var roleEnum))
        {
            throw new ArgumentException("Invalid user role");
        }

        var user = new ApplicationUser
        {
            UserName = request.Email,
            Email = request.Email,
            PhoneNumber = string.IsNullOrWhiteSpace(request.PhoneNumber) ? null : request.PhoneNumber.Trim(),
            FirstName = request.FirstName,
            LastName = request.LastName,
            UserRole = roleEnum,
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            StaffPassword = roleEnum != UserRole.STUDENT ? request.Password : null
        };

        var result = await _userManager.CreateAsync(user, request.Password);
        if (!result.Succeeded)
        {
            var errors = string.Join(", ", result.Errors.Select(e => e.Description));
            throw new InvalidOperationException($"User creation failed: {errors}");
        }

        var roleName = roleEnum.ToString();
        if (!await _roleManager.RoleExistsAsync(roleName))
        {
            await _roleManager.CreateAsync(new IdentityRole<Guid>(roleName));
        }

        await _userManager.AddToRoleAsync(user, roleName);

        // Handle Role specific setups
        if ((roleEnum == UserRole.SUPERVISOR || roleEnum == UserRole.WARDEN) && request.AssignedBuildingIds != null)
        {
            foreach (var bldId in request.AssignedBuildingIds)
            {
                _dbContext.SupervisorBuildings.Add(new SupervisorBuilding
                {
                    SupervisorUserId = user.Id,
                    BuildingId = bldId,
                    AssignedAt = DateTime.UtcNow
                });
            }
            await _dbContext.SaveChangesAsync();
        }
        else if (roleEnum == UserRole.STUDENT)
        {
            var student = new Student
            {
                UserId = user.Id,
                RollNumber = request.RollNumber ?? $"STU-{Guid.NewGuid().ToString()[..6].ToUpper()}",
                Status = StudentStatus.ACTIVE,
                AdmissionDate = DateTime.UtcNow
            };
            _dbContext.Students.Add(student);
            await _dbContext.SaveChangesAsync();
        }

        var assignedBuildingIds = await GetAssignedBuildingIdsAsync(user.Id);

        return new UserProfileDto(
            user.Id,
            user.Email,
            user.FirstName,
            user.LastName,
            roleName,
            assignedBuildingIds
        );
    }

    private async Task<AuthResponseDto> GenerateAuthResponseAsync(ApplicationUser user)
    {
        var roles = await _userManager.GetRolesAsync(user);
        var roleName = roles.FirstOrDefault() ?? user.UserRole.ToString();
        var assignedBuildingIds = await GetAssignedBuildingIdsAsync(user.Id);

        var (accessToken, jwtId, expiresAt) = _jwtTokenService.GenerateAccessToken(
            user.Id, user.Email!, roleName, assignedBuildingIds);

        var (rawRefreshToken, tokenHash) = _jwtTokenService.GenerateRefreshToken();

        var refreshTokenEntity = new RefreshToken
        {
            UserId = user.Id,
            TokenHash = tokenHash,
            JwtId = jwtId,
            IsUsed = false,
            IsRevoked = false,
            ExpiresAt = DateTime.UtcNow.AddDays(_jwtSettings.RefreshTokenExpirationDays)
        };

        _dbContext.RefreshTokens.Add(refreshTokenEntity);
        await _dbContext.SaveChangesAsync();

        var userProfile = new UserProfileDto(
            user.Id,
            user.Email!,
            user.FirstName,
            user.LastName,
            roleName,
            assignedBuildingIds
        );

        return new AuthResponseDto(
            accessToken,
            rawRefreshToken,
            _jwtSettings.AccessTokenExpirationMinutes * 60,
            userProfile
        );
    }

    private async Task<List<Guid>> GetAssignedBuildingIdsAsync(Guid userId)
    {
        return await _dbContext.SupervisorBuildings
            .Where(sb => sb.SupervisorUserId == userId)
            .Select(sb => sb.BuildingId)
            .ToListAsync();
    }
}
