using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;
using HostelManagement.Domain.Entities;
using HostelManagement.Domain.Enums;
using HostelManagement.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace HostelManagement.Infrastructure.Persistence;

public static class PersistenceStore
{
    private static readonly object SyncLock = new();
    private static string? _filePath;
    public static bool IsEnabled { get; set; }

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = false,
        ReferenceHandler = ReferenceHandler.IgnoreCycles,
    };

    public static void ConfigurePath(string dataDirectory)
    {
        Directory.CreateDirectory(dataDirectory);
        _filePath = Path.Combine(dataDirectory, "greenview_state.json");
    }

    public class SnapshotDto
    {
        public List<Hostel> Hostels { get; set; } = new();
        public List<Building> Buildings { get; set; } = new();
        public List<Floor> Floors { get; set; } = new();
        public List<Room> Rooms { get; set; } = new();
        public List<Bed> Beds { get; set; } = new();
        public List<ApplicationUser> StudentUsers { get; set; } = new();
        public List<IdentityUserRole<Guid>> StudentUserRoles { get; set; } = new();
        public List<SupervisorBuilding> SupervisorBuildings { get; set; } = new();
        public List<Student> Students { get; set; } = new();
        public List<RoomAssignment> RoomAssignments { get; set; } = new();
        public List<RentInvoice> RentInvoices { get; set; } = new();
        public List<Payment> Payments { get; set; } = new();
        public List<ServiceRequest> ServiceRequests { get; set; } = new();
    }

    public static bool TryLoadSnapshot(ApplicationDbContext db)
    {
        if (string.IsNullOrEmpty(_filePath) || !File.Exists(_filePath))
            return false;

        try
        {
            string json;
            lock (SyncLock)
            {
                json = File.ReadAllText(_filePath);
            }

            var snapshot = JsonSerializer.Deserialize<SnapshotDto>(json, JsonOptions);
            if (snapshot == null || snapshot.Buildings.Count == 0)
                return false;

            IsEnabled = false;

            if (!db.Hostels.Any() && snapshot.Hostels.Count > 0)
            {
                foreach (var h in snapshot.Hostels)
                    h.Buildings = new List<Building>();
                db.Hostels.AddRange(snapshot.Hostels);
            }

            if (!db.Buildings.Any() && snapshot.Buildings.Count > 0)
            {
                foreach (var b in snapshot.Buildings)
                {
                    b.Hostel = null!;
                    b.Floors = new List<Floor>();
                    b.SupervisorAssignments = new List<SupervisorBuilding>();
                }
                db.Buildings.AddRange(snapshot.Buildings);
            }

            if (!db.Floors.Any() && snapshot.Floors.Count > 0)
            {
                foreach (var f in snapshot.Floors)
                {
                    f.Building = null!;
                    f.Rooms = new List<Room>();
                }
                db.Floors.AddRange(snapshot.Floors);
            }

            if (!db.Rooms.Any() && snapshot.Rooms.Count > 0)
            {
                foreach (var r in snapshot.Rooms)
                {
                    r.Floor = null!;
                    r.Beds = new List<Bed>();
                }
                db.Rooms.AddRange(snapshot.Rooms);
            }

            if (!db.Beds.Any() && snapshot.Beds.Count > 0)
            {
                foreach (var bed in snapshot.Beds)
                {
                    bed.Room = null!;
                    bed.CurrentStudent = null;
                    bed.Assignments = new List<RoomAssignment>();
                }
                db.Beds.AddRange(snapshot.Beds);
            }

            if (snapshot.StudentUsers.Count > 0)
            {
                var existingUserIds = db.Users.Select(u => u.Id).ToHashSet();
                var newUsers = snapshot.StudentUsers.Where(u => !existingUserIds.Contains(u.Id)).ToList();
                if (newUsers.Count > 0)
                    db.Users.AddRange(newUsers);
            }

            if (snapshot.StudentUserRoles.Count > 0)
            {
                var existingRoles = db.UserRoles.Select(ur => new { ur.UserId, ur.RoleId }).ToHashSet();
                var newUserRoles = snapshot.StudentUserRoles
                    .Where(ur => !existingRoles.Contains(new { ur.UserId, ur.RoleId }))
                    .ToList();
                if (newUserRoles.Count > 0)
                    db.UserRoles.AddRange(newUserRoles);
            }

            if (!db.Students.Any() && snapshot.Students.Count > 0)
            {
                foreach (var s in snapshot.Students)
                {
                    s.AssignedBed = null;
                    s.Assignments = new List<RoomAssignment>();
                    s.Invoices = new List<RentInvoice>();
                }
                db.Students.AddRange(snapshot.Students);
            }

            if (!db.SupervisorBuildings.Any() && snapshot.SupervisorBuildings.Count > 0)
            {
                foreach (var sb in snapshot.SupervisorBuildings)
                    sb.Building = null!;
                db.SupervisorBuildings.AddRange(snapshot.SupervisorBuildings);
            }

            if (!db.RoomAssignments.Any() && snapshot.RoomAssignments.Count > 0)
            {
                foreach (var a in snapshot.RoomAssignments)
                {
                    a.Bed = null!;
                    a.Student = null!;
                }
                db.RoomAssignments.AddRange(snapshot.RoomAssignments);
            }

            if (!db.RentInvoices.Any() && snapshot.RentInvoices.Count > 0)
            {
                foreach (var i in snapshot.RentInvoices)
                {
                    i.Student = null!;
                    i.Bed = null!;
                    i.Payments = new List<Payment>();
                }
                db.RentInvoices.AddRange(snapshot.RentInvoices);
            }

            if (!db.Payments.Any() && snapshot.Payments.Count > 0)
            {
                foreach (var p in snapshot.Payments)
                    p.RentInvoice = null!;
                db.Payments.AddRange(snapshot.Payments);
            }

            if (!db.ServiceRequests.Any() && snapshot.ServiceRequests.Count > 0)
            {
                foreach (var sr in snapshot.ServiceRequests)
                {
                    sr.Student = null!;
                    sr.Building = null!;
                }
                db.ServiceRequests.AddRange(snapshot.ServiceRequests);
            }

            db.SaveChanges();
            return true;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Snapshot load warning: {ex.Message}");
            return false;
        }
    }

    public static void SaveSnapshot(ApplicationDbContext db)
    {
        if (!IsEnabled || string.IsNullOrEmpty(_filePath))
            return;

        try
        {
            var nonAdminUsers = db.Users
                .AsNoTracking()
                .Where(u => u.UserRole != UserRole.ADMIN)
                .ToList();
            var nonAdminUserIds = nonAdminUsers.Select(u => u.Id).ToHashSet();

            var snapshot = new SnapshotDto
            {
                Hostels = db.Hostels.AsNoTracking().ToList(),
                Buildings = db.Buildings.AsNoTracking().ToList(),
                Floors = db.Floors.AsNoTracking().ToList(),
                Rooms = db.Rooms.AsNoTracking().ToList(),
                Beds = db.Beds.AsNoTracking().ToList(),
                StudentUsers = nonAdminUsers,
                StudentUserRoles = db.UserRoles
                    .AsNoTracking()
                    .Where(ur => nonAdminUserIds.Contains(ur.UserId))
                    .ToList(),
                SupervisorBuildings = db.SupervisorBuildings.AsNoTracking().ToList(),
                Students = db.Students.AsNoTracking().ToList(),
                RoomAssignments = db.RoomAssignments.AsNoTracking().ToList(),
                RentInvoices = db.RentInvoices.AsNoTracking().ToList(),
                Payments = db.Payments.AsNoTracking().ToList(),
                ServiceRequests = db.ServiceRequests.AsNoTracking().ToList(),
            };

            var json = JsonSerializer.Serialize(snapshot, JsonOptions);
            var tempPath = _filePath + ".tmp";

            lock (SyncLock)
            {
                File.WriteAllText(tempPath, json);
                File.Copy(tempPath, _filePath, overwrite: true);
                File.Delete(tempPath);
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Snapshot save warning: {ex.Message}");
        }
    }
}
