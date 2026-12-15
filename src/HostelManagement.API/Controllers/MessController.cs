using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.AspNetCore.Authorization;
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

    private static readonly DateTime CycleStartDate = new(2026, 10, 12);

    private static readonly List<MealTimingInfo> MealTimings = new()
    {
        new("Breakfast", "07:30 AM – 09:30 AM", new TimeSpan(7, 30, 0), new TimeSpan(9, 30, 0)),
        new("Lunch", "12:30 PM – 02:30 PM", new TimeSpan(12, 30, 0), new TimeSpan(14, 30, 0)),
        new("Evening Snacks", "05:00 PM – 06:00 PM", new TimeSpan(17, 0, 0), new TimeSpan(18, 0, 0)),
        new("Dinner", "07:30 PM – 09:30 PM", new TimeSpan(19, 30, 0), new TimeSpan(21, 30, 0)),
    };

    private static readonly List<MessDayItem> MenuDays = new()
    {
        new() { DayNumber = 1, DayLabel = "Monday Day 1", Breakfast = "Dal Paratha, Tea & Milk, Achar, Chutney, Corn Flakes", Lunch = "Kadi Pakoda, Hing Jeera Aloo, Jeera Rice, Roti, Salad", EveningSnacks = "Cole Slaw Sandwich", Dinner = "Dal Panchmel, Baigan Bharta, Corn Peas Pulao" },
        new() { DayNumber = 2, DayLabel = "Tuesday Day 2", Breakfast = "Wada, Two Chutneys, Tea, Milk, Bread, Butter, Corn Flakes", Lunch = "Rajma Raseela, Corn, Aloo Badi, Raita, Plain Rice, Roti", EveningSnacks = "Aloo Patties, Ketchup, Tea", Dinner = "Masoor Dal, Mix Veg, Jeera Rice, Roti, Salad, Gulab Jamun" },
        new() { DayNumber = 3, DayLabel = "Wednesday Day 3", Breakfast = "Aloo Paratha, Curd, Tea, Milk, Achar, Corn Flakes", Lunch = "Moong Dal Tadka, Arbi Aloo Masala, Jeera Pulao, Raita", EveningSnacks = "Veg Cutlets", Dinner = "Urad Chilka, Paneer Butter Masala, Murg Makhani, Rice, Roti" },
        new() { DayNumber = 4, DayLabel = "Thursday Day 4", Breakfast = "Idli with Sambhar, Tea, Milk, Tomato Chutney, Corn Flakes", Lunch = "Poori, Chole, Khata Meetha Kadu, Rice, Salad, Chanch", EveningSnacks = "Samosa", Dinner = "Masoor Dal, Palak Makai, Plain Rice, Roti, Salad, Suji Halwa" },
        new() { DayNumber = 5, DayLabel = "Friday Day 5", Breakfast = "Methi Paratha, Tea, Milk, Achar, Chutney, Corn Flakes", Lunch = "Mix Dal Tadka, Dum Aloo, Hing Jeera Pulao, Raita", EveningSnacks = "French Fries", Dinner = "Egg Curry, Paneer Bhurji, Chana Malka Dal, Plain Rice, Roti" },
        new() { DayNumber = 6, DayLabel = "Saturday Day 6", Breakfast = "Pav Bhaji, Tea, Milk, Onion, Butter, Corn Flakes", Lunch = "Veg Biryani, Raita, Punjabi Dal, Roti, Salad", EveningSnacks = "Macaroni, Tea", Dinner = "Mix Dal, Lauki Kofta, Jeera Rice, Roti, Jalebi" },
        new() { DayNumber = 7, DayLabel = "Sunday Day 7", Breakfast = "Seviyan Upma, Bread Butter, Chutney, Tea, Milk, Corn Flakes", Lunch = "Chole, Bhature, Rice, Raita, Ring Onion, Masala Chanch", EveningSnacks = "Aloo Tikki Chat", Dinner = "Chicken Lababdaar, Paneer Do Piyaza, Plain Rice, Roti, Salad" },
        new() { DayNumber = 8, DayLabel = "Monday Day 8", Breakfast = "Bread Omelette, Aloo Sandwich, Tomato Ketchup, Corn Flakes", Lunch = "Tadka Moong Dal, Mattar Aloo, Plain Rice, Roti, Raita", EveningSnacks = "Mix Veg Pakoda", Dinner = "Dal Makhanni, Mattar Aloo, Plain Rice, Roti" },
        new() { DayNumber = 9, DayLabel = "Tuesday Day 9", Breakfast = "Lobiyan Dal Paratha, Curd, Chutney, Tea, Milk, Corn Flakes", Lunch = "Kale Chana, Aloo Capsicum Masala, Plain Rice, Roti, Raita, Salad", EveningSnacks = "Aloo Papdi Chaat, Tea", Dinner = "Chilly Mushroom, Fried Rice, Lauki Chana Dal, Roti, Kesari Kheer" },
        new() { DayNumber = 10, DayLabel = "Wednesday Day 10", Breakfast = "Uttapam with Sambhar, Tea, Milk, Tomato Chutney, Corn Flakes", Lunch = "Tor Dal, Chatpate Aloo Dhaniya, Plain Rice, Missi Roti", EveningSnacks = "Maggi, Tea", Dinner = "Chicken Curry, Paneer Tawa Khurchan Do Piyaza, Plain Rice, Roti, Salad" },
        new() { DayNumber = 11, DayLabel = "Thursday Day 11", Breakfast = "Poha Masala, Tomato Ketchup, Tea, Milk, Achar, Curd, Corn Flakes", Lunch = "Methi Aloo, Hing Dal Tadka, Plain Rice, Roti, Salad", EveningSnacks = "Veg Noodles, Tea", Dinner = "Veg Kofta, Dal Mix, Plain Rice, Roti, Salad, Shahi Tukda" },
        new() { DayNumber = 12, DayLabel = "Friday Day 12", Breakfast = "Chole Kulche, Onion, Achar, Tea, Milk, Corn Flakes", Lunch = "Subz Soya Biryani, Raita, Dal Tadka, Roti, Salad", EveningSnacks = "Ragda Patties, Tea", Dinner = "Egg Bhurji, Paneer Kadhai, Plain Rice, Roti, Salad" },
        new() { DayNumber = 13, DayLabel = "Saturday Day 13", Breakfast = "Poori Bhaji, Tea, Milk, Achar, Corn Flakes", Lunch = "Methi Mattar Corn, Lasooni Dal, Plain Rice, Roti, Raita, Salad", EveningSnacks = "Bread Pakoda, Chutney, Tea", Dinner = "Sarso Ka Saag, Dal Dhaba, Plain Rice, Besan Roti, Fruit Custard" },
        new() { DayNumber = 14, DayLabel = "Sunday Day 14", Breakfast = "Mix Paratha, Achar, Tea, Milk, Corn Flakes", Lunch = "Yellow Dal, Kathal Masala, Tadka, Rice, Roti, Raita", EveningSnacks = "Vada Pav, Tea", Dinner = "Chicken Dumpukht, Paneer Handi, Masoor Malka Dal, Rice, Roti" },
        new() { DayNumber = 15, DayLabel = "Monday Day 15", Breakfast = "Sev Bhaji with Plain Paratha, Tea, Milk, Achar, Corn Flakes", Lunch = "Chole, Bhature, Rice, Raita, Ring Onion, Masala Chanch", EveningSnacks = "Burger, Tea", Dinner = "Palak Kofta, Mix Dal, Veg Pulao, Roti" },
    };

    private static int GetCycleDayNumber(DateTime date)
    {
        var diffDays = (date.Date - CycleStartDate.Date).Days;
        return ((diffDays % 15) + 15) % 15 + 1;
    }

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

        int todayCycleDay = GetCycleDayNumber(now);
        var todayMenu = MenuDays.First(d => d.DayNumber == todayCycleDay);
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
            var tomorrowMenu = MenuDays.First(d => d.DayNumber == tomorrowCycleDay);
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
            fullMenu = MenuDays
        });
    }

    [Authorize(Roles = "ADMIN,MESS_INCHARGE")]
    [HttpPut("menu/{dayNumber:int}")]
    public ActionResult UpdateDayMenu(int dayNumber, [FromBody] UpdateMessDayRequest request)
    {
        var day = MenuDays.FirstOrDefault(d => d.DayNumber == dayNumber);
        if (day == null) return NotFound(new { message = "Menu day not found." });

        day.Breakfast = request.Breakfast;
        day.Lunch = request.Lunch;
        day.EveningSnacks = request.EveningSnacks;
        day.Dinner = request.Dinner;

        return Ok(day);
    }
}
