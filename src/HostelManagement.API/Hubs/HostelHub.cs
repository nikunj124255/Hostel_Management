using System;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace HostelManagement.API.Hubs;

[Authorize]
public class HostelHub : Hub
{
    public async Task JoinBuildingGroup(string buildingId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"Building-{buildingId}");
    }

    public async Task LeaveBuildingGroup(string buildingId)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"Building-{buildingId}");
    }
}
