using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using HostelManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace HostelManagement.API.Authorization;

public class BuildingAccessHandler : AuthorizationHandler<BuildingAccessRequirement>
{
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IServiceProvider _serviceProvider;

    public BuildingAccessHandler(IHttpContextAccessor httpContextAccessor, IServiceProvider serviceProvider)
    {
        _httpContextAccessor = httpContextAccessor;
        _serviceProvider = serviceProvider;
    }

    protected override async Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        BuildingAccessRequirement requirement)
    {
        if (context.User.IsInRole("ADMIN"))
        {
            context.Succeed(requirement);
            return;
        }

        var httpContext = _httpContextAccessor.HttpContext;
        if (httpContext == null)
        {
            context.Fail();
            return;
        }

        // Try extracting buildingId from Route Data
        Guid buildingId = Guid.Empty;
        if (httpContext.Request.RouteValues.TryGetValue("buildingId", out var bldVal) ||
            httpContext.Request.RouteValues.TryGetValue("id", out bldVal))
        {
            _ = Guid.TryParse(bldVal?.ToString(), out buildingId);
        }

        // Try extracting from Query String if not in route
        if (buildingId == Guid.Empty && httpContext.Request.Query.TryGetValue("buildingId", out var queryVal))
        {
            _ = Guid.TryParse(queryVal.ToString(), out buildingId);
        }

        if (buildingId == Guid.Empty)
        {
            // If no specific building requested in route/query, allow controller logic or default pass for list endpoints
            context.Succeed(requirement);
            return;
        }

        var userIdClaim = context.User.FindFirst("userId")?.Value ?? context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim) || !Guid.TryParse(userIdClaim, out var userId))
        {
            context.Fail();
            return;
        }

        if (context.User.IsInRole("SUPERVISOR"))
        {
            // Check building claim first for speed
            var assignedClaims = context.User.FindAll("assignedBuildingId").Select(c => c.Value).ToList();
            if (assignedClaims.Contains(buildingId.ToString()))
            {
                context.Succeed(requirement);
                return;
            }

            // Fallback: DB verification
            using var scope = _serviceProvider.CreateScope();
            var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var isAssigned = await dbContext.SupervisorBuildings
                .AnyAsync(sb => sb.SupervisorUserId == userId && sb.BuildingId == buildingId);

            if (isAssigned)
            {
                context.Succeed(requirement);
            }
            else
            {
                context.Fail(); // 403 Forbidden! Enforces building isolation
            }
            return;
        }

        if (context.User.IsInRole("STUDENT"))
        {
            // Student building authorization: check if student is assigned to this building
            using var scope = _serviceProvider.CreateScope();
            var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

            var isStudentInBuilding = await dbContext.Students
                .Include(s => s.AssignedBed)
                .ThenInclude(b => b!.Room)
                .ThenInclude(r => r.Floor)
                .AnyAsync(s => s.UserId == userId && s.AssignedBed != null && s.AssignedBed.Room.Floor.BuildingId == buildingId);

            if (isStudentInBuilding)
            {
                context.Succeed(requirement);
            }
            else
            {
                context.Fail();
            }
            return;
        }

        context.Fail();
    }
}
