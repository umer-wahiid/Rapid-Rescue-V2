using Microsoft.AspNetCore.SignalR;

namespace RapidResuce.SignalHub
{
    public class AmbulanceTrackingHub : Hub
    {
        public override async Task OnConnectedAsync()
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, "Dispatchers");
            await base.OnConnectedAsync();
        }

        public async Task SendLocationUpdate(string ambulanceId, double latitude, double longitude)
        {
            await Clients.All.SendAsync("ReceiveLocationUpdate", ambulanceId, latitude, longitude);
        }

        public async Task JoinDispatcherGroup()
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, "Dispatchers");
        }
    }
}
