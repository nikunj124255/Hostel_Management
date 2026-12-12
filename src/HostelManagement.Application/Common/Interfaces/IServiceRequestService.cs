using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using HostelManagement.Application.DTOs.ServiceRequests;

namespace HostelManagement.Application.Common.Interfaces;

public interface IServiceRequestService
{
    Task<ServiceRequestDto> CreateRequestAsync(CreateServiceRequestDto request, Guid studentUserId);
    Task<List<ServiceRequestDto>> GetRequestsByStudentUserIdAsync(Guid studentUserId);
    Task<List<ServiceRequestDto>> GetRequestsByBuildingIdAsync(Guid buildingId);
    Task<ServiceRequestDto> UpdateRequestStatusAsync(Guid requestId, UpdateServiceRequestStatusDto dto);
}
