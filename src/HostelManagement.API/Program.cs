using System;
using System.Linq;
using System.Text;
using HostelManagement.API.Authorization;
using HostelManagement.API.Hubs;
using HostelManagement.Application.Common.Interfaces;
using HostelManagement.Application.Common.Models;
using HostelManagement.Infrastructure.Authentication;
using HostelManagement.Infrastructure.Identity;
using HostelManagement.Infrastructure.Persistence;
using HostelManagement.Infrastructure.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);

// 1. Configure Options
builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection(JwtSettings.SectionName));
var jwtSettings = builder.Configuration.GetSection(JwtSettings.SectionName).Get<JwtSettings>() ?? new JwtSettings();

// 2. Add DbContext (Configured with In-Memory fallback for immediate zero-config execution)
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");

builder.Services.AddDbContext<ApplicationDbContext>(options =>
{
    options.UseInMemoryDatabase("GreenViewHostelDb");
});

// 3. Add Identity
builder.Services.AddIdentity<ApplicationUser, IdentityRole<Guid>>(options =>
{
    options.Password.RequireDigit = true;
    options.Password.RequireLowercase = true;
    options.Password.RequireUppercase = true;
    options.Password.RequireNonAlphanumeric = false;
    options.Password.RequiredLength = 6;
    options.User.RequireUniqueEmail = true;
})
.AddEntityFrameworkStores<ApplicationDbContext>()
.AddDefaultTokenProviders();

// 4. Add Authentication & JWT
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = jwtSettings.Issuer,
        ValidAudience = jwtSettings.Audience,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings.Secret)),
        ClockSkew = TimeSpan.Zero
    };
});

// 5. Add Authorization & Custom Building Isolation Handlers
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<IAuthorizationHandler, BuildingAccessHandler>();

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("BuildingAccess", policy =>
        policy.Requirements.Add(new BuildingAccessRequirement()));
});

// 6. Register Application Services
builder.Services.AddScoped<IJwtTokenService, JwtTokenService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IInfrastructureService, InfrastructureService>();
builder.Services.AddScoped<IBedAllocationService, BedAllocationService>();
builder.Services.AddScoped<IRentBillingService, RentBillingService>();
builder.Services.AddScoped<IServiceRequestService, ServiceRequestService>();

// 7. Add Controllers & SignalR
builder.Services.AddControllers();
builder.Services.AddSignalR();
builder.Services.AddEndpointsApiExplorer();

// 8. Configure Swagger with JWT Bearer Token support
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "Green View Hostel Management API", Version = "v1" });

    var securityScheme = new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Description = "Enter JWT Bearer token format: Bearer {token}",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Reference = new OpenApiReference
        {
            Id = JwtBearerDefaults.AuthenticationScheme,
            Type = ReferenceType.SecurityScheme
        }
    };
    c.AddSecurityDefinition(securityScheme.Reference.Id, securityScheme);
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        { securityScheme, Array.Empty<string>() }
    });
});

// 9. Add CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var app = builder.Build();

// 10. Seed Database on Startup
PersistenceStore.ConfigurePath(System.IO.Path.Combine(app.Environment.ContentRootPath, "Data"));
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    try
    {
        var dbContext = services.GetRequiredService<ApplicationDbContext>();
        var userManager = services.GetRequiredService<UserManager<ApplicationUser>>();
        var roleManager = services.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        await DatabaseSeeder.SeedAsync(dbContext, userManager, roleManager);

        // Ensure all registered students retain the STUDENT role
        var studentUserIds = await dbContext.Students.Select(s => s.UserId).ToListAsync();
        foreach (var sUserId in studentUserIds)
        {
            var sUser = await userManager.FindByIdAsync(sUserId.ToString());
            if (sUser != null && sUser.UserRole != HostelManagement.Domain.Enums.UserRole.STUDENT)
            {
                var currentRoles = await userManager.GetRolesAsync(sUser);
                if (currentRoles.Count > 0)
                    await userManager.RemoveFromRolesAsync(sUser, currentRoles);
                await userManager.AddToRoleAsync(sUser, "STUDENT");
                sUser.UserRole = HostelManagement.Domain.Enums.UserRole.STUDENT;
                await userManager.UpdateAsync(sUser);
            }
        }
        await dbContext.SaveChangesAsync();
    }
    catch (Exception ex)
    {
        Console.WriteLine($"Database seeding info: {ex.Message}");
    }
}

// 11. Configure Middleware Pipeline
app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "Green View API v1");
    c.RoutePrefix = "swagger"; // Serve Swagger at /swagger
});

app.UseCors("AllowAll");
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<HostelHub>("/hubs/hostel");

app.Run();
