using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;

namespace HostelManagement.API.Controllers;

[ApiController]
[Route("api/v1/mess")]
public class MessController : ControllerBase
{
    public record MealTimingInfo(string MealType, string TimeRange, TimeSpan Start, TimeSpan End);

    public class MessDayItem
    {
        public int DayNumber { get; set; }
        public string DayLabel { get; set; } = string.Empty;
        public string Breakfast { get; set; } = string.Empty;
        public string Lunch { get; set; } = string.Empty;
        public string EveningSnacks { get; set; } = string.Empty;
        public string Dinner { get; set; } = string.Empty;
    }

    public record UpdateMessDayRequest(
        string Breakfast,
        string Lunch,
        string EveningSnacks,
        string Dinner
    );

    private static readonly object MenuFileLock = new();
    private readonly string _menuFilePath;

    public MessController(IWebHostEnvironment env)
    {
        var dataDir = Path.Combine(env.ContentRootPath, "Data");
        Directory.CreateDirectory(dataDir);
        _menuFilePath = Path.Combine(dataDir, "mess_menu_v2.json");
    }

    private static readonly List<MealTimingInfo> MealTimings = new()
    {
        new("Breakfast", "07:30 AM – 09:30 AM", new TimeSpan(7, 30, 0), new TimeSpan(9, 30, 0)),
        new("Lunch", "12:30 PM – 02:30 PM", new TimeSpan(12, 30, 0), new TimeSpan(14, 30, 0)),
        new("Evening Snacks", "05:00 PM – 06:00 PM", new TimeSpan(17, 0, 0), new TimeSpan(18, 0, 0)),
        new("Dinner", "07:30 PM – 09:30 PM", new TimeSpan(19, 30, 0), new TimeSpan(21, 30, 0)),
    };

    private static List<MessDayItem> CreateDefaultMenu() => new()
    {
        new()
        {
            DayNumber = 1,
            DayLabel = "Monday",
            Breakfast = "Plain Paratha, Aloo Bhaji, Tea & Milk, Achar, Chutney, Corn Flakes",
            Lunch = "Rajma Masala, Soya Saag Aloo, Roti, Salad, Raita, Plain Rice",
            EveningSnacks = "Veg Chowmein, Veg Lung Fung",
            Dinner = "Dal Panchmel, Salad, Gobhi Aloo, Rice, Roti"
        },
        new()
        {
            DayNumber = 2,
            DayLabel = "Tuesday",
            Breakfast = "Paneer Paratha, Chutneys, Curd, Achar, Tea, Milk, Bread, Butter, Corn Flakes",
            Lunch = "Vegetarian Biryani, Raita, Yellow Dal, Roti, Salad",
            EveningSnacks = "Samosa, Tea",
            Dinner = "Masoor Dal, Mix Veg, Rice, Roti, Salad, Jalebi"
        },
        new()
        {
            DayNumber = 3,
            DayLabel = "Wednesday",
            Breakfast = "Bread Omelette, Aloo Sandwich, Tomato Ketchup, Corn Flakes",
            Lunch = "Kadi Pakoda, Jeera Aloo, Rice, Roti",
            EveningSnacks = "Pasta White Sauce, Hot & Sour Soup",
            Dinner = "Mix Dal, Kadhai Paneer, Murg Curry, Rice, Roti"
        },
        new()
        {
            DayNumber = 4,
            DayLabel = "Thursday",
            Breakfast = "Idli with Sambhar, Tea, Milk, Tomato Chutney, Corn Flakes",
            Lunch = "Poori, Chole, Khata Meetha Kadu, Rice, Salad, Chanch",
            EveningSnacks = "Maggi, Tea",
            Dinner = "Aloo Bhujiya, Rice, Dal Makhani, Roti, Salad, Suji Halwa"
        },
        new()
        {
            DayNumber = 5,
            DayLabel = "Friday",
            Breakfast = "Aloo Paratha, Tea, Milk, Achar, Chutney, Corn Flakes",
            Lunch = "Mix Dal Tadka, Dum Aloo, Rice, Raita, Roti",
            EveningSnacks = "Bread Pakoda, Chutney, Tea",
            Dinner = "Egg Curry, Paneer Bhurji, Chana Malka Dal, Plain Rice, Roti"
        },
        new()
        {
            DayNumber = 6,
            DayLabel = "Saturday",
            Breakfast = "Methi Paratha, Curd, Tea, Milk, Achar, Corn Flakes",
            Lunch = "Rajasthani Dal, Arbi Aloo Masala, Jeera Pulao, Raita",
            EveningSnacks = "Vada Pav, Tea",
            Dinner = "Urad Dal Tadka, Lauki Kofta, Jeera Rice, Roti, Gulab Jamun"
        },
        new()
        {
            DayNumber = 7,
            DayLabel = "Sunday",
            Breakfast = "Poha Masala, Bread Butter, Chutney, Tea, Milk, Corn Flakes",
            Lunch = "Chole, Bhature, Rice, Raita, Salad, Masala Chanch",
            EveningSnacks = "French Fries, Tea",
            Dinner = "Chicken Lababdaar, Paneer Do Piyaza, Plain Rice, Roti, Salad"
        },
    };

    private List<MessDayItem> LoadMenu()
    {
        lock (MenuFileLock)
        {
            if (System.IO.File.Exists(_menuFilePath))
            {
                try
                {
                    var json = System.IO.File.ReadAllText(_menuFilePath);
                    var list = JsonSerializer.Deserialize<List<MessDayItem>>(json, new JsonSerializerOptions
                    {
                        PropertyNameCaseInsensitive = true
                    });
                    if (list != null && list.Count == 7)
                        return list;
                }
                catch
                {
                    // fall back to default
                }
            }

            var initial = CreateDefaultMenu();
            SaveMenu(initial);
            return initial;
        }
    }

    private void SaveMenu(List<MessDayItem> items)
    {
        lock (MenuFileLock)
        {
            var json = JsonSerializer.Serialize(items, new JsonSerializerOptions { WriteIndented = true });
            System.IO.File.WriteAllText(_menuFilePath, json);
        }
    }

    private static int GetCycleDayNumber(DateTime date) =>
        date.DayOfWeek == DayOfWeek.Sunday ? 7 : (int)date.DayOfWeek;

    private static string GetItemsForMeal(MessDayItem day, string mealType) => mealType switch
    {
        "Breakfast" => day.Breakfast,
        "Lunch" => day.Lunch,
        "Evening Snacks" => day.EveningSnacks,
        "Dinner" => day.Dinner,
        _ => day.Breakfast
    };

    [Authorize]
    [HttpGet("schedule")]
    public ActionResult GetSchedule([FromQuery] string? date = null, [FromQuery] string? time = null)
    {
        var now = DateTime.Now;
        if (!string.IsNullOrWhiteSpace(date) && DateTime.TryParse(date, out var parsedDate))
        {
            now = parsedDate.Date + now.TimeOfDay;
        }
        if (!string.IsNullOrWhiteSpace(time) && TimeSpan.TryParse(time, out var parsedTime))
        {
            now = now.Date + parsedTime;
        }

        var menuDays = LoadMenu();
        int todayCycleDay = GetCycleDayNumber(now);
        var todayMenu = menuDays.First(d => d.DayNumber == todayCycleDay);
        var currentTime = now.TimeOfDay;

        var todayMeals = MealTimings.Select(m =>
        {
            string status = currentTime < m.Start
                ? "UPCOMING"
                : currentTime <= m.End
                    ? "SERVING_NOW"
                    : "COMPLETED";

            return new
            {
                mealType = m.MealType,
                timeRange = m.TimeRange,
                items = GetItemsForMeal(todayMenu, m.MealType),
                status
            };
        }).ToList();

        var activeOrNext = todayMeals.FirstOrDefault(m => m.status == "SERVING_NOW" || m.status == "UPCOMING");
        object upcomingMeal;

        if (activeOrNext != null)
        {
            upcomingMeal = new
            {
                dayNumber = todayMenu.DayNumber,
                dayLabel = todayMenu.DayLabel,
                date = now.ToString("dd MMM yyyy"),
                mealType = activeOrNext.mealType,
                timeRange = activeOrNext.timeRange,
                items = activeOrNext.items,
                isServingNow = activeOrNext.status == "SERVING_NOW",
                isTomorrow = false
            };
        }
        else
        {
            var tomorrow = now.AddDays(1);
            int tomorrowCycleDay = GetCycleDayNumber(tomorrow);
            var tomorrowMenu = menuDays.First(d => d.DayNumber == tomorrowCycleDay);
            var firstMeal = MealTimings[0];

            upcomingMeal = new
            {
                dayNumber = tomorrowMenu.DayNumber,
                dayLabel = tomorrowMenu.DayLabel,
                date = tomorrow.ToString("dd MMM yyyy"),
                mealType = firstMeal.MealType,
                timeRange = firstMeal.TimeRange,
                items = tomorrowMenu.Breakfast,
                isServingNow = false,
                isTomorrow = true
            };
        }

        return Ok(new
        {
            serverDate = now.ToString("yyyy-MM-dd"),
            serverTime = now.ToString("HH:mm:ss"),
            serverDateTimeFormatted = now.ToString("ddd, dd MMM yyyy • hh:mm tt"),
            currentDayNumber = todayMenu.DayNumber,
            currentDayLabel = todayMenu.DayLabel,
            mealTimings = MealTimings.Select(m => new { mealType = m.MealType, timeRange = m.TimeRange }),
            upcomingMeal,
            todayMeals,
            fullMenu = menuDays
        });
    }

    [Authorize(Roles = "SUPERVISOR")]
    [HttpPut("menu/{dayNumber:int}")]
    public ActionResult UpdateDayMenu(int dayNumber, [FromBody] UpdateMessDayRequest request)
    {
        var menuDays = LoadMenu();
        var day = menuDays.FirstOrDefault(d => d.DayNumber == dayNumber);
        if (day == null) return NotFound(new { message = "Menu day not found." });

        day.Breakfast = request.Breakfast;
        day.Lunch = request.Lunch;
        day.EveningSnacks = request.EveningSnacks;
        day.Dinner = request.Dinner;

        SaveMenu(menuDays);
        return Ok(day);
    }

    [Authorize(Roles = "SUPERVISOR")]
    [HttpPost("menu/reset")]
    public ActionResult ResetMenu()
    {
        var defaults = CreateDefaultMenu();
        SaveMenu(defaults);
        return Ok(defaults);
    }
}
