using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using HostelManagement.Application.Common.Interfaces;
using HostelManagement.Application.DTOs.ServiceRequests;
using HostelManagement.Domain.Entities;
using HostelManagement.Domain.Enums;
using HostelManagement.Infrastructure.Identity;
using HostelManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace HostelManagement.Infrastructure.Services;

public class ServiceRequestService : IServiceRequestService
{
    private readonly ApplicationDbContext _dbContext;
    private readonly UserManager<ApplicationUser> _userManager;

    public ServiceRequestService(ApplicationDbContext dbContext, UserManager<ApplicationUser> userManager)
    {
        _dbContext = dbContext;
        _userManager = userManager;
    }

    public async Task<ServiceRequestDto> CreateRequestAsync(CreateServiceRequestDto request, Guid studentUserId)
    {
        var student = await _dbContext.Students
            .Include(s => s.AssignedBed)
                .ThenInclude(b => b!.Room)
                    .ThenInclude(r => r.Floor)
            .FirstOrDefaultAsync(s => s.UserId == studentUserId);

        if (student == null || student.AssignedBed == null)
        {
            throw new InvalidOperationException("Student profile or assigned bed not found. Only resident students can submit service requests.");
        }

        Enum.TryParse<ServiceCategory>(request.Category, true, out var category);
        Enum.TryParse<ServicePriority>(request.Priority, true, out var priority);

        var serviceReq = new ServiceRequest
        {
            StudentId = student.Id,
            BuildingId = student.AssignedBed.Room.Floor.BuildingId,
            RoomId = student.AssignedBed.RoomId,
            Category = category,
            Priority = priority,
            Status = RequestStatus.SUBMITTED,
            Title = request.Title,
            Description = request.Description,
            AttachmentUrl = request.AttachmentUrl,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.ServiceRequests.Add(serviceReq);
        await _dbContext.SaveChangesAsync();

        return await MapToDtoAsync(serviceReq);
    }

    public async Task<List<ServiceRequestDto>> GetRequestsByStudentUserIdAsync(Guid studentUserId)
    {
        var student = await _dbContext.Students.FirstOrDefaultAsync(s => s.UserId == studentUserId);
        if (student == null)
            return new List<ServiceRequestDto>();

        var requests = await _dbContext.ServiceRequests
            .Include(r => r.Student)
            .Include(r => r.Building)
            .Include(r => r.Room)
            .Where(r => r.StudentId == student.Id)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        var result = new List<ServiceRequestDto>();
        foreach (var req in requests)
        {
            result.Add(await MapToDtoAsync(req));
        }

        return result;
    }

    public async Task<List<ServiceRequestDto>> GetRequestsByBuildingIdAsync(Guid buildingId)
    {
        var requests = await _dbContext.ServiceRequests
            .Include(r => r.Student)
            .Include(r => r.Building)
            .Include(r => r.Room)
            .Where(r => r.BuildingId == buildingId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        var result = new List<ServiceRequestDto>();
        foreach (var req in requests)
        {
            result.Add(await MapToDtoAsync(req));
        }

        return result;
    }

    public async Task<ServiceRequestDto> UpdateRequestStatusAsync(Guid requestId, UpdateServiceRequestStatusDto dto)
    {
        var request = await _dbContext.ServiceRequests
            .Include(r => r.Student)
            .Include(r => r.Building)
            .Include(r => r.Room)
            .FirstOrDefaultAsync(r => r.Id == requestId);

        if (request == null)
            throw new KeyNotFoundException("Service request not found");

        if (Enum.TryParse<RequestStatus>(dto.Status, true, out var newStatus))
        {
            request.Status = newStatus;
            if (newStatus == RequestStatus.RESOLVED || newStatus == RequestStatus.CLOSED)
            {
                request.ResolvedAt = DateTime.UtcNow;
            }
        }

        if (dto.AssignedToUserId.HasValue)
        {
            request.AssignedToUserId = dto.AssignedToUserId.Value;
        }

        if (!string.IsNullOrEmpty(dto.ResolutionNotes))
        {
            request.ResolutionNotes = dto.ResolutionNotes;
        }

        await _dbContext.SaveChangesAsync();

        return await MapToDtoAsync(request);
    }

    private async Task<ServiceRequestDto> MapToDtoAsync(ServiceRequest req)
    {
        var user = req.Student != null ? await _userManager.FindByIdAsync(req.Student.UserId.ToString()) : null;
        var studentName = user != null ? $"{user.FirstName} {user.LastName}" : req.Student?.RollNumber ?? "Resident";

        return new ServiceRequestDto(
            req.Id,
            req.StudentId,
            studentName,
            req.Student?.RollNumber ?? "",
            req.BuildingId,
            req.Building?.Name ?? "",
            req.RoomId,
            req.Room?.RoomNumber ?? "",
            req.Category.ToString(),
            req.Priority.ToString(),
            req.Status.ToString(),
            req.Title,
            req.Description,
            req.AttachmentUrl,
            req.AssignedToUserId,
            req.ResolutionNotes,
            req.CreatedAt,
            req.ResolvedAt
        );
    }
}
