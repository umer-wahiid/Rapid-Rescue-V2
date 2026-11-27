using Microsoft.AspNetCore.SignalR;
using RapidResuce.Context;
using RapidResuce.Enums;
using RapidResuce.Models;

namespace RapidResuce.SignalHub
{
    public class LocationHub : Hub
    {
        private readonly ApplicationDbContext _context;
        public LocationHub(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task SendLocation(double latitude, double longitude)
        {
            var httpContext = Context.GetHttpContext();
            var session = httpContext?.Session;
            if (session == null)
                return;

            var roleString = session.GetString("UserRole");
            var userId = session.GetInt32("RRUserId") ?? 0;
            if (userId == 0)
                return;

            if (!Enum.TryParse(roleString, out UserRole role) || role != UserRole.Driver)
                return;

            var ambulance = _context.Ambulances.FirstOrDefault(amb => amb.DriverId == userId && !amb.IsDeleted);
            if (ambulance == null)
                return;

            await Clients.All.SendAsync("ReceiveLocation", userId, ambulance.VehicleNumber, latitude, longitude);
        }
    }
}
