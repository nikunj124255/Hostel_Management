using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Claims;
using System.Text.Json;
using System.Threading.Tasks;
using HostelManagement.Infrastructure.Identity;
using HostelManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HostelManagement.API.Controllers;

[ApiController]
[Route("api/v1/laundry")]
public class LaundryController : ControllerBase
{
    public class LaundryDaySlot
    {
        public string Day { get; set; } = string.Empty;
        public bool IsOpen { get; set; } = true;
        public string DropOffTime { get; set; } = string.Empty;
        public string PickUpTime { get; set; } = string.Empty;
        public string Notes { get; set; } = string.Empty;
    }

    public class LaundryScheduleDocument
    {
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public List<LaundryDaySlot> Days { get; set; } = new();
    }

    public class LaundryPickupRecord
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid StudentId { get; set; }
        public string StudentName { get; set; } = string.Empty;
        public string StudentCode { get; set; } = string.Empty;
        public string BedCode { get; set; } = string.Empty;
        public string Phone { get; set; } = string.Empty;
        public string BagCode { get; set; } = string.Empty;
        public int ClothesCount { get; set; }
        public string ServiceType { get; set; } = "Regular Wash";
        public string PickupDay { get; set; } = string.Empty;
        public string PickupDate { get; set; } = string.Empty;
        public string PickupTime { get; set; } = string.Empty;
        public string DeliveryDay { get; set; } = string.Empty;
        public string DeliveryDate { get; set; } = string.Empty;
        public string? DeliveredDate { get; set; }
        public DateTime? DeliveredAt { get; set; }
        public string? ImageUrl { get; set; }
        public string Status { get; set; } = "BOOKED";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }

    public record UpdateLaundryScheduleRequest(List<LaundryDaySlot> Days);
    public record CreateLaundryPickupRequest(
        string BagCode,
        int ClothesCount,
        string ServiceType,
        string PickupDay,
        string PickupDate,
        string PickupTime,
        string DeliveryDay = "",
        string DeliveryDate = "",
        string? ImageUrl = null
    );
    public record UpdatePickupStatusRequest(string Status);

    private static readonly object FileLock = new();
    private static readonly object PickupsLock = new();
    private readonly string _filePath;
    private readonly string _pickupsPath;
    private readonly ApplicationDbContext _dbContext;
    private readonly UserManager<ApplicationUser> _userManager;

    public LaundryController(
        IWebHostEnvironment env,
        ApplicationDbContext dbContext,
        UserManager<ApplicationUser> userManager)
    {
        var dataDir = Path.Combine(env.ContentRootPath, "Data");
        Directory.CreateDirectory(dataDir);
        _filePath = Path.Combine(dataDir, "laundry_schedule.json");
        _pickupsPath = Path.Combine(dataDir, "laundry_pickups.json");
        _dbContext = dbContext;
        _userManager = userManager;
    }

    private static List<LaundryDaySlot> CreateDefaultSchedule() => new()
    {
        new() { Day = "Monday", IsOpen = true, DropOffTime = "08:00 AM – 10:30 AM", PickUpTime = "05:30 PM – 07:30 PM", Notes = "Boys Buildings (B01–B05)" },
        new() { Day = "Tuesday", IsOpen = true, DropOffTime = "08:00 AM – 10:30 AM", PickUpTime = "05:30 PM – 07:30 PM", Notes = "Boys Buildings (B06–B10)" },
        new() { Day = "Wednesday", IsOpen = true, DropOffTime = "08:00 AM – 10:30 AM", PickUpTime = "05:30 PM – 07:30 PM", Notes = "Girls Buildings (G01–G05)" },
        new() { Day = "Thursday", IsOpen = true, DropOffTime = "08:00 AM – 10:30 AM", PickUpTime = "05:30 PM – 07:30 PM", Notes = "Girls Buildings (G06–G10)" },
        new() { Day = "Friday", IsOpen = true, DropOffTime = "08:00 AM – 10:30 AM", PickUpTime = "05:30 PM – 07:30 PM", Notes = "All Buildings (Express / Bed Linen)" },
        new() { Day = "Saturday", IsOpen = true, DropOffTime = "09:00 AM – 12:00 PM", PickUpTime = "05:00 PM – 07:00 PM", Notes = "All Buildings (Weekend Batch)" },
        new() { Day = "Sunday", IsOpen = false, DropOffTime = "Closed", PickUpTime = "Closed", Notes = "Weekly Maintenance & Machine Sanitizing" },
    };

    private LaundryScheduleDocument LoadDocument()
    {
        lock (FileLock)
        {
            if (System.IO.File.Exists(_filePath))
            {
                try
                {
                    var json = System.IO.File.ReadAllText(_filePath);
                    var doc = JsonSerializer.Deserialize<LaundryScheduleDocument>(json, new JsonSerializerOptions
                    {
                        PropertyNameCaseInsensitive = true
                    });
                    if (doc?.Days != null && doc.Days.Count > 0)
                    {
                        return doc;
                    }
                }
                catch
                {
                    // Fall back to default schedule if file is malformed
                }
            }

            var initial = new LaundryScheduleDocument
            {
                UpdatedAt = DateTime.UtcNow,
                Days = CreateDefaultSchedule()
            };
            SaveDocument(initial);
            return initial;
        }
    }

    private void SaveDocument(LaundryScheduleDocument doc)
    {
        lock (FileLock)
        {
            var json = JsonSerializer.Serialize(doc, new JsonSerializerOptions { WriteIndented = true });
            System.IO.File.WriteAllText(_filePath, json);
        }
    }

    private List<LaundryPickupRecord> LoadPickups()
    {
        lock (PickupsLock)
        {
            if (System.IO.File.Exists(_pickupsPath))
            {
                try
                {
                    var json = System.IO.File.ReadAllText(_pickupsPath);
                    var list = JsonSerializer.Deserialize<List<LaundryPickupRecord>>(json, new JsonSerializerOptions
                    {
                        PropertyNameCaseInsensitive = true
                    });
                    if (list != null) return list;
                }
                catch
                {
                    // ignore malformed file
                }
            }
            return new List<LaundryPickupRecord>();
        }
    }

    private void SavePickups(List<LaundryPickupRecord> list)
    {
        lock (PickupsLock)
        {
            var json = JsonSerializer.Serialize(list, new JsonSerializerOptions { WriteIndented = true });
            System.IO.File.WriteAllText(_pickupsPath, json);
        }
    }

    [Authorize]
    [HttpGet("schedule")]
    public ActionResult GetSchedule()
    {
        var doc = LoadDocument();
        var todayName = DateTime.Now.DayOfWeek.ToString();
        var todaySlot = doc.Days.FirstOrDefault(d => string.Equals(d.Day, todayName, StringComparison.OrdinalIgnoreCase));

        return Ok(new
        {
            updatedAt = doc.UpdatedAt,
            todayDayName = todayName,
            todaySlot,
            days = doc.Days
        });
    }

    [Authorize(Roles = "ADMIN")]
    [HttpPut("schedule")]
    public ActionResult UpdateSchedule([FromBody] UpdateLaundryScheduleRequest request)
    {
        if (request?.Days == null || request.Days.Count == 0)
            return BadRequest(new { message = "Weekly laundry days are required." });

        var sanitized = request.Days.Select(d => new LaundryDaySlot
        {
            Day = d.Day.Trim(),
            IsOpen = d.IsOpen,
            DropOffTime = d.IsOpen ? (string.IsNullOrWhiteSpace(d.DropOffTime) ? "08:00 AM – 10:30 AM" : d.DropOffTime.Trim()) : "Closed",
            PickUpTime = d.IsOpen ? (string.IsNullOrWhiteSpace(d.PickUpTime) ? "05:30 PM – 07:30 PM" : d.PickUpTime.Trim()) : "Closed",
            Notes = d.Notes?.Trim() ?? string.Empty
        }).ToList();

        var doc = new LaundryScheduleDocument
        {
            UpdatedAt = DateTime.UtcNow,
            Days = sanitized
        };
        SaveDocument(doc);

        var todayName = DateTime.Now.DayOfWeek.ToString();
        var todaySlot = doc.Days.FirstOrDefault(d => string.Equals(d.Day, todayName, StringComparison.OrdinalIgnoreCase));

        return Ok(new
        {
            updatedAt = doc.UpdatedAt,
            todayDayName = todayName,
            todaySlot,
            days = doc.Days
        });
    }

    [Authorize(Roles = "STUDENT")]
    [HttpGet("pickups/my")]
    public async Task<ActionResult<List<LaundryPickupRecord>>> GetMyPickups()
    {
        var userIdClaim = User.FindFirst("userId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        var student = await _dbContext.Students.FirstOrDefaultAsync(s => s.UserId == userId);
        if (student == null)
            return NotFound(new { message = "Student profile not found." });

        var pickups = LoadPickups()
            .Where(p => p.StudentId == student.Id)
            .OrderByDescending(p => p.CreatedAt)
            .ToList();
        return Ok(pickups);
    }

    [Authorize(Roles = "STUDENT")]
    [HttpPost("pickups")]
    public async Task<ActionResult<LaundryPickupRecord>> CreatePickup([FromBody] CreateLaundryPickupRequest request)
    {
        var userIdClaim = User.FindFirst("userId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        if (string.IsNullOrWhiteSpace(request.BagCode))
            return BadRequest(new { message = "External laundry bag code is required." });
        if (request.ClothesCount < 1 || request.ClothesCount > 10)
            return BadRequest(new { message = "Number of clothes must be between 1 and 10." });

        var now = DateTime.Now;
        var todayName = now.DayOfWeek.ToString();
        var scheduleDoc = LoadDocument();
        var todaySlot = scheduleDoc.Days.FirstOrDefault(d =>
            string.Equals(d.Day, todayName, StringComparison.OrdinalIgnoreCase) && d.IsOpen);
        var currentTime = now.TimeOfDay;
        var windowStart = new TimeSpan(16, 30, 0);
        var windowEnd = new TimeSpan(18, 30, 0);

        if (todaySlot == null || currentTime < windowStart || currentTime > windowEnd)
        {
            return BadRequest(new
            {
                message = "Book Laundry Pickup is only available to proceed on an open laundry day between 04:30 PM and 06:30 PM."
            });
        }

        var student = await _dbContext.Students
            .Include(s => s.AssignedBed)
            .FirstOrDefaultAsync(s => s.UserId == userId);
        if (student == null)
            return NotFound(new { message = "Student profile not found." });

        var user = await _userManager.FindByIdAsync(userId.ToString());
        var studentName = user != null ? $"{user.FirstName} {user.LastName}".Trim() : student.RollNumber;

        var record = new LaundryPickupRecord
        {
            Id = Guid.NewGuid(),
            StudentId = student.Id,
            StudentName = studentName,
            StudentCode = student.RollNumber,
            BedCode = student.AssignedBed?.BedCode ?? "Unassigned",
            Phone = student.EmergencyContactPhone,
            BagCode = request.BagCode.Trim().ToUpperInvariant(),
            ClothesCount = request.ClothesCount,
            ServiceType = string.IsNullOrWhiteSpace(request.ServiceType) ? "Regular Wash" : request.ServiceType.Trim(),
            PickupDay = request.PickupDay?.Trim() ?? "",
            PickupDate = request.PickupDate?.Trim() ?? "",
            PickupTime = request.PickupTime?.Trim() ?? "",
            DeliveryDay = request.DeliveryDay?.Trim() ?? "",
            DeliveryDate = request.DeliveryDate?.Trim() ?? "",
            ImageUrl = request.ImageUrl,
            Status = "BOOKED",
            CreatedAt = DateTime.UtcNow
        };

        var all = LoadPickups();
        all.Add(record);
        SavePickups(all);

        return Ok(record);
    }

    [Authorize(Roles = "ADMIN,SUPERVISOR,WARDEN")]
    [HttpGet("pickups")]
    public ActionResult<List<LaundryPickupRecord>> GetAllPickups()
    {
        var all = LoadPickups().OrderByDescending(p => p.CreatedAt).ToList();
        return Ok(all);
    }

    [Authorize(Roles = "ADMIN,SUPERVISOR,WARDEN")]
    [HttpPut("pickups/{pickupId:guid}/status")]
    public ActionResult<LaundryPickupRecord> UpdatePickupStatus(Guid pickupId, [FromBody] UpdatePickupStatusRequest request)
    {
        var all = LoadPickups();
        var item = all.FirstOrDefault(p => p.Id == pickupId);
        if (item == null)
            return NotFound(new { message = "Laundry pickup record not found." });

        var nextStatus = string.IsNullOrWhiteSpace(request.Status) ? item.Status : request.Status.Trim().ToUpperInvariant();
        item.Status = nextStatus;
        if (nextStatus == "DELIVERED" || nextStatus == "COMPLETED")
        {
            var now = DateTime.Now;
            item.DeliveredAt = DateTime.UtcNow;
            item.DeliveredDate = now.ToString("dddd, dd MMM yyyy • hh:mm tt");
        }
        else
        {
            item.DeliveredAt = null;
            item.DeliveredDate = null;
        }
        SavePickups(all);
        return Ok(item);
    }
}
