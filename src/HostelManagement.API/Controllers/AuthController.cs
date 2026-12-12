using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using HostelManagement.Application.Common.Interfaces;
using HostelManagement.Application.DTOs.Auth;
using HostelManagement.Infrastructure.Identity;
using HostelManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HostelManagement.API.Controllers;

[ApiController]
[Route("api/v1/auth")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly ApplicationDbContext _dbContext;
    private readonly UserManager<ApplicationUser> _userManager;

    public AuthController(
        IAuthService authService,
        ApplicationDbContext dbContext,
        UserManager<ApplicationUser> userManager)
    {
        _authService = authService;
        _dbContext = dbContext;
        _userManager = userManager;
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponseDto>> Login([FromBody] LoginRequestDto request)
    {
        var response = await _authService.LoginAsync(request);
        return Ok(response);
    }

    [HttpPost("refresh")]
    public async Task<ActionResult<AuthResponseDto>> RefreshToken([FromBody] RefreshTokenRequestDto request)
    {
        var response = await _authService.RefreshTokenAsync(request);
        return Ok(response);
    }

    [Authorize]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout([FromBody] RefreshTokenRequestDto request)
    {
        var userIdClaim = User.FindFirst("userId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (Guid.TryParse(userIdClaim, out var userId))
        {
            await _authService.LogoutAsync(userId, request.RefreshToken);
        }
        return Ok(new { message = "Logged out successfully" });
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPost("register")]
    public async Task<ActionResult<UserProfileDto>> Register([FromBody] RegisterUserDto request)
    {
        var profile = await _authService.RegisterUserAsync(request);
        return Ok(profile);
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<UserProfileDto>> GetCurrentUser()
    {
        var userIdClaim = User.FindFirst("userId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId))
        {
            return Unauthorized();
        }

        var profile = await _authService.GetCurrentUserProfileAsync(userId);
        return Ok(profile);
    }

    [AllowAnonymous]
    [HttpGet("student-assist")]
    public async Task<ActionResult> GetStudentLoginAssist()
    {
        var students = await _dbContext.Students
            .Include(s => s.AssignedBed)
            .OrderBy(s => s.RollNumber)
            .ToListAsync();

        var list = new System.Collections.Generic.List<object>();
        foreach (var s in students)
        {
            var u = await _userManager.FindByIdAsync(s.UserId.ToString());
            if (u == null) continue;
            list.Add(new
            {
                studentCode = s.RollNumber,
                fullName = $"{u.FirstName} {u.LastName}".Trim(),
                email = u.Email ?? string.Empty,
                assignedBedCode = s.AssignedBed?.BedCode
            });
        }

        return Ok(list);
    }

    [Authorize(Roles = "STUDENT")]
    [HttpGet("my-student-profile")]
    public async Task<ActionResult> GetMyStudentProfile()
    {
        var userIdClaim = User.FindFirst("userId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        var s = await _dbContext.Students
            .Include(x => x.AssignedBed)
            .FirstOrDefaultAsync(x => x.UserId == userId);

        if (s == null) return NotFound(new { message = "Student profile not found." });

        var u = await _userManager.FindByIdAsync(userId.ToString());
        return Ok(new
        {
            id = s.Id,
            studentCode = s.RollNumber,
            fullName = u != null ? $"{u.FirstName} {u.LastName}".Trim() : s.RollNumber,
            email = u?.Email ?? string.Empty,
            assignedBedCode = s.AssignedBed?.BedCode,
            phone = s.EmergencyContactPhone,
            dateOfBirth = s.DateOfBirth,
            bloodGroup = s.BloodGroup,
            fatherName = s.FatherName,
            fatherPhone = s.FatherPhone,
            motherName = s.MotherName,
            motherPhone = s.MotherPhone,
            photoUrl = s.PhotoUrl
        });
    }
}
