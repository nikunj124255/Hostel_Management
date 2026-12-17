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
            if (u == null || !u.IsActive || !string.Equals(s.PortalRequestStatus, "APPROVED", StringComparison.OrdinalIgnoreCase)) continue;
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

    private static readonly HashSet<string> AllowedStaffRoles = new(StringComparer.OrdinalIgnoreCase)
    {
        "SUPERVISOR",
        "MESS_INCHARGE",
        "WARDEN"
    };

    [Authorize(Roles = "ADMIN")]
    [HttpGet("staff")]
    public async Task<ActionResult> GetStaffAccounts()
    {
        var staffUsers = await _dbContext.Users
            .Where(u =>
                u.UserRole == HostelManagement.Domain.Enums.UserRole.SUPERVISOR ||
                u.UserRole == HostelManagement.Domain.Enums.UserRole.MESS_INCHARGE ||
                u.UserRole == HostelManagement.Domain.Enums.UserRole.WARDEN)
            .OrderBy(u => u.FirstName)
            .ToListAsync();

        var assignments = await _dbContext.SupervisorBuildings.ToListAsync();
        var result = staffUsers.Select(u => new
        {
            id = u.Id,
            firstName = u.FirstName,
            lastName = u.LastName,
            email = u.Email ?? string.Empty,
            phoneNumber = u.PhoneNumber ?? string.Empty,
            password = u.StaffPassword ?? string.Empty,
            role = u.UserRole.ToString(),
            isActive = u.IsActive,
            createdAt = u.CreatedAt,
            assignedBuildingIds = assignments
                .Where(a => a.SupervisorUserId == u.Id)
                .Select(a => a.BuildingId)
                .ToList()
        }).ToList();

        return Ok(result);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPost("staff")]
    public async Task<ActionResult<UserProfileDto>> CreateStaffAccount([FromBody] RegisterUserDto request)
    {
        if (string.IsNullOrWhiteSpace(request.Role) || !AllowedStaffRoles.Contains(request.Role.Trim()))
        {
            return BadRequest(new
            {
                message = "Only SUPERVISOR, MESS_INCHARGE, and WARDEN roles can be created here."
            });
        }

        var profile = await _authService.RegisterUserAsync(request);
        return Ok(profile);
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPut("staff/{staffUserId:guid}/status")]
    public async Task<ActionResult> ToggleStaffStatus(Guid staffUserId, [FromQuery] bool isActive)
    {
        var user = await _userManager.FindByIdAsync(staffUserId.ToString());
        if (user == null || !AllowedStaffRoles.Contains(user.UserRole.ToString()))
            return NotFound(new { message = "Staff account not found." });

        user.IsActive = isActive;
        await _userManager.UpdateAsync(user);
        return Ok(new { id = user.Id, isActive = user.IsActive });
    }

    public record UpdateStaffRequest(
        string? FirstName,
        string? LastName,
        string? Email,
        string? PhoneNumber,
        string? Password,
        string? Role,
        System.Collections.Generic.List<Guid>? AssignedBuildingIds
    );

    [Authorize(Roles = "ADMIN")]
    [HttpPut("staff/{staffUserId:guid}")]
    public async Task<ActionResult> UpdateStaffAccount(Guid staffUserId, [FromBody] UpdateStaffRequest request)
    {
        var user = await _userManager.FindByIdAsync(staffUserId.ToString());
        if (user == null || !AllowedStaffRoles.Contains(user.UserRole.ToString()))
            return NotFound(new { message = "Staff account not found." });

        if (!string.IsNullOrWhiteSpace(request.FirstName))
            user.FirstName = request.FirstName.Trim();
        if (!string.IsNullOrWhiteSpace(request.LastName))
            user.LastName = request.LastName.Trim();
        if (request.PhoneNumber != null)
            user.PhoneNumber = string.IsNullOrWhiteSpace(request.PhoneNumber) ? null : request.PhoneNumber.Trim();

        if (!string.IsNullOrWhiteSpace(request.Email))
        {
            var trimmedEmail = request.Email.Trim();
            if (!string.Equals(user.Email, trimmedEmail, StringComparison.OrdinalIgnoreCase))
            {
                var existing = await _userManager.FindByEmailAsync(trimmedEmail);
                if (existing != null && existing.Id != user.Id)
                    return BadRequest(new { message = "Another account already uses that email." });

                user.Email = trimmedEmail;
                user.UserName = trimmedEmail;
                user.NormalizedEmail = trimmedEmail.ToUpperInvariant();
                user.NormalizedUserName = trimmedEmail.ToUpperInvariant();
            }
        }

        if (!string.IsNullOrWhiteSpace(request.Role))
        {
            var targetRole = request.Role.Trim().ToUpperInvariant();
            if (!AllowedStaffRoles.Contains(targetRole))
                return BadRequest(new { message = "Only SUPERVISOR, MESS_INCHARGE, and WARDEN roles are allowed." });

            if (Enum.TryParse<HostelManagement.Domain.Enums.UserRole>(targetRole, true, out var roleEnum) && roleEnum != user.UserRole)
            {
                var currentRoles = await _userManager.GetRolesAsync(user);
                if (currentRoles.Count > 0)
                    await _userManager.RemoveFromRolesAsync(user, currentRoles);
                await _userManager.AddToRoleAsync(user, targetRole);
                user.UserRole = roleEnum;
            }
        }

        if (!string.IsNullOrWhiteSpace(request.Password))
        {
            var resetToken = await _userManager.GeneratePasswordResetTokenAsync(user);
            var pwResult = await _userManager.ResetPasswordAsync(user, resetToken, request.Password);
            if (!pwResult.Succeeded)
            {
                var errors = string.Join(", ", pwResult.Errors.Select(e => e.Description));
                return BadRequest(new { message = $"Password update failed: {errors}" });
            }
            user.StaffPassword = request.Password;
        }

        await _userManager.UpdateAsync(user);

        if (request.AssignedBuildingIds != null)
        {
            var existingLinks = await _dbContext.SupervisorBuildings
                .Where(sb => sb.SupervisorUserId == staffUserId)
                .ToListAsync();
            if (existingLinks.Count > 0)
                _dbContext.SupervisorBuildings.RemoveRange(existingLinks);

            if (user.UserRole != HostelManagement.Domain.Enums.UserRole.MESS_INCHARGE)
            {
                foreach (var bId in request.AssignedBuildingIds.Distinct())
                {
                    _dbContext.SupervisorBuildings.Add(new HostelManagement.Domain.Entities.SupervisorBuilding
                    {
                        SupervisorUserId = user.Id,
                        BuildingId = bId
                    });
                }
            }
        }

        await _dbContext.SaveChangesAsync();

        var assignedIds = await _dbContext.SupervisorBuildings
            .Where(sb => sb.SupervisorUserId == user.Id)
            .Select(sb => sb.BuildingId)
            .ToListAsync();

        return Ok(new
        {
            id = user.Id,
            firstName = user.FirstName,
            lastName = user.LastName,
            email = user.Email ?? string.Empty,
            phoneNumber = user.PhoneNumber ?? string.Empty,
            password = user.StaffPassword ?? string.Empty,
            role = user.UserRole.ToString(),
            isActive = user.IsActive,
            createdAt = user.CreatedAt,
            assignedBuildingIds = assignedIds
        });
    }

    [Authorize(Roles = "ADMIN")]
    [HttpDelete("staff/{staffUserId:guid}")]
    public async Task<ActionResult> DeleteStaffAccount(Guid staffUserId)
    {
        var user = await _userManager.FindByIdAsync(staffUserId.ToString());
        if (user == null || !AllowedStaffRoles.Contains(user.UserRole.ToString()))
            return NotFound(new { message = "Staff account not found." });

        var links = await _dbContext.SupervisorBuildings
            .Where(sb => sb.SupervisorUserId == staffUserId)
            .ToListAsync();
        if (links.Count > 0)
            _dbContext.SupervisorBuildings.RemoveRange(links);

        await _userManager.DeleteAsync(user);
        await _dbContext.SaveChangesAsync();
        return Ok(new { message = "Staff account deleted." });
    }

    [Authorize(Roles = "ADMIN")]
    [HttpGet("student-portal")]
    public async Task<ActionResult> GetStudentPortalAccounts()
    {
        var students = await _dbContext.Students
            .Include(s => s.AssignedBed!)
                .ThenInclude(b => b.Room!)
                    .ThenInclude(r => r.Floor!)
                        .ThenInclude(f => f.Building)
            .Include(s => s.Invoices)
                .ThenInclude(i => i.Payments)
            .OrderByDescending(s => s.PortalRequestStatus == "PENDING")
            .ThenByDescending(s => s.PortalRequestedAt)
            .ThenBy(s => s.RollNumber)
            .ToListAsync();

        var list = new System.Collections.Generic.List<object>();
        foreach (var s in students)
        {
            var u = await _userManager.FindByIdAsync(s.UserId.ToString());
            if (u == null) continue;

            var latestInvoice = s.Invoices.OrderByDescending(i => i.CreatedAt).FirstOrDefault();
            var latestPayment = latestInvoice?.Payments.OrderByDescending(p => p.PaymentDate).FirstOrDefault();

            list.Add(new
            {
                studentId = s.Id,
                userId = u.Id,
                studentCode = s.RollNumber,
                fullName = $"{u.FirstName} {u.LastName}".Trim(),
                email = u.Email ?? string.Empty,
                defaultPassword = string.IsNullOrWhiteSpace(s.PortalPassword) ? "Student@123456" : s.PortalPassword,
                isPortalActive = u.IsActive,
                portalRequestStatus = string.IsNullOrWhiteSpace(s.PortalRequestStatus) ? "APPROVED" : s.PortalRequestStatus,
                portalRequestedAt = s.PortalRequestedAt,
                assignedBedCode = s.AssignedBed?.BedCode,
                buildingName = s.AssignedBed?.Room?.Floor?.Building?.Name,
                buildingCode = s.AssignedBed?.Room?.Floor?.Building?.Code,
                floorNumber = s.AssignedBed?.Room?.Floor?.FloorNumber,
                roomNumber = s.AssignedBed?.Room?.RoomNumber,
                bedNumber = s.AssignedBed?.BedNumber,
                phone = s.EmergencyContactPhone,
                dateOfBirth = s.DateOfBirth,
                bloodGroup = s.BloodGroup,
                fatherName = s.FatherName,
                fatherPhone = s.FatherPhone,
                motherName = s.MotherName,
                motherPhone = s.MotherPhone,
                photoUrl = s.PhotoUrl,
                latestInvoiceAmount = latestInvoice?.TotalAmount,
                latestPaidAmount = latestInvoice?.PaidAmount,
                latestPaymentMode = latestPayment?.PaymentMode.ToString(),
                latestReceiptNumber = latestPayment?.ReceiptNumber,
                latestPaymentDate = latestPayment?.PaymentDate
            });
        }

        return Ok(list);
    }

    public record StudentPortalDecisionRequest(bool Accept);

    [Authorize(Roles = "ADMIN")]
    [HttpPost("student-portal/{studentId:guid}/decision")]
    public async Task<ActionResult> DecideStudentPortalRequest(Guid studentId, [FromBody] StudentPortalDecisionRequest request)
    {
        var student = await _dbContext.Students.FirstOrDefaultAsync(s => s.Id == studentId);
        if (student == null)
            return NotFound(new { message = "Student not found." });

        var user = await _userManager.FindByIdAsync(student.UserId.ToString());
        if (user == null)
            return NotFound(new { message = "Student login account not found." });

        if (request.Accept)
        {
            user.IsActive = true;
            student.PortalRequestStatus = "APPROVED";
        }
        else
        {
            user.IsActive = false;
            student.PortalRequestStatus = "DECLINED";
        }

        await _userManager.UpdateAsync(user);
        await _dbContext.SaveChangesAsync();

        return Ok(new
        {
            studentId = student.Id,
            isPortalActive = user.IsActive,
            portalRequestStatus = student.PortalRequestStatus
        });
    }

    public record UpdateStudentCredentialsRequest(string? Email, string? Password, string? StudentCode);

    [Authorize(Roles = "ADMIN")]
    [HttpPut("student-portal/{studentId:guid}/credentials")]
    public async Task<ActionResult> UpdateStudentCredentials(Guid studentId, [FromBody] UpdateStudentCredentialsRequest request)
    {
        var student = await _dbContext.Students.FirstOrDefaultAsync(s => s.Id == studentId);
        if (student == null)
            return NotFound(new { message = "Student not found." });

        var user = await _userManager.FindByIdAsync(student.UserId.ToString());
        if (user == null)
            return NotFound(new { message = "Student login account not found." });

        if (!string.IsNullOrWhiteSpace(request.Email))
        {
            var trimmedEmail = request.Email.Trim();
            if (!string.Equals(user.Email, trimmedEmail, StringComparison.OrdinalIgnoreCase))
            {
                var existing = await _userManager.FindByEmailAsync(trimmedEmail);
                if (existing != null && existing.Id != user.Id)
                    return BadRequest(new { message = "Another account already uses that email." });

                user.Email = trimmedEmail;
                user.UserName = trimmedEmail;
                user.NormalizedEmail = trimmedEmail.ToUpperInvariant();
                user.NormalizedUserName = trimmedEmail.ToUpperInvariant();
                await _userManager.UpdateAsync(user);
            }
        }

        if (!string.IsNullOrWhiteSpace(request.Password))
        {
            var resetToken = await _userManager.GeneratePasswordResetTokenAsync(user);
            var pwResult = await _userManager.ResetPasswordAsync(user, resetToken, request.Password);
            if (!pwResult.Succeeded)
            {
                var errors = string.Join(", ", pwResult.Errors.Select(e => e.Description));
                return BadRequest(new { message = $"Password update failed: {errors}" });
            }
            student.PortalPassword = request.Password;
        }

        if (!string.IsNullOrWhiteSpace(request.StudentCode))
        {
            var trimmedCode = request.StudentCode.Trim().ToUpperInvariant();
            var codeExists = await _dbContext.Students.AnyAsync(s => s.Id != student.Id && s.RollNumber == trimmedCode);
            if (codeExists)
                return BadRequest(new { message = "Another student already uses that Unique ID." });

            student.RollNumber = trimmedCode;
        }

        await _dbContext.SaveChangesAsync();

        return Ok(new
        {
            studentId = student.Id,
            studentCode = student.RollNumber,
            email = user.Email ?? string.Empty,
            defaultPassword = student.PortalPassword
        });
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPut("student-portal/{studentId:guid}/access")]
    public async Task<ActionResult> ToggleStudentPortalAccess(Guid studentId, [FromQuery] bool isActive)
    {
        var student = await _dbContext.Students.FirstOrDefaultAsync(s => s.Id == studentId);
        if (student == null)
            return NotFound(new { message = "Student not found." });

        var user = await _userManager.FindByIdAsync(student.UserId.ToString());
        if (user == null)
            return NotFound(new { message = "Student login account not found." });

        user.IsActive = isActive;
        await _userManager.UpdateAsync(user);
        await _dbContext.SaveChangesAsync();

        return Ok(new { studentId = student.Id, isPortalActive = user.IsActive });
    }
}
