using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using HostelManagement.Domain.Entities;
using HostelManagement.Domain.Enums;
using HostelManagement.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace HostelManagement.Infrastructure.Persistence;

public static class DatabaseSeeder
{
    public static async Task SeedAsync(
        ApplicationDbContext dbContext,
        UserManager<ApplicationUser> userManager,
        RoleManager<IdentityRole<Guid>> roleManager)
    {
        // Ensure Database is created
        await dbContext.Database.EnsureCreatedAsync();

        // 1. Seed Roles
        string[] roles = ["ADMIN", "SUPERVISOR", "MESS_INCHARGE", "WARDEN", "STUDENT"];
        foreach (var role in roles)
        {
            if (!await roleManager.RoleExistsAsync(role))
            {
                await roleManager.CreateAsync(new IdentityRole<Guid>(role));
            }
        }

        // 2. Seed Admin User
        var adminEmail = "admin@greenview.com";
        var adminUser = await userManager.FindByEmailAsync(adminEmail);
        if (adminUser == null)
        {
            adminUser = new ApplicationUser
            {
                UserName = adminEmail,
                Email = adminEmail,
                FirstName = "System",
                LastName = "Administrator",
                UserRole = UserRole.ADMIN,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };
            var result = await userManager.CreateAsync(adminUser, "Admin@123456");
            if (result.Succeeded)
            {
                await userManager.AddToRoleAsync(adminUser, "ADMIN");
            }
        }

        // 3. Seed Supervisor User
        var supervisorEmail = "supervisor@greenview.com";
        var supervisorUser = await userManager.FindByEmailAsync(supervisorEmail);
        if (supervisorUser == null)
        {
            supervisorUser = new ApplicationUser
            {
                UserName = supervisorEmail,
                Email = supervisorEmail,
                FirstName = "Building",
                LastName = "Supervisor",
                UserRole = UserRole.SUPERVISOR,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };
            var result = await userManager.CreateAsync(supervisorUser, "Supervisor@123456");
            if (result.Succeeded)
            {
                await userManager.AddToRoleAsync(supervisorUser, "SUPERVISOR");
            }
        }

        // Restore persisted data from disk if available
        if (PersistenceStore.TryLoadSnapshot(dbContext))
        {
            PersistenceStore.IsEnabled = true;
            return;
        }

        // 4. Seed Hostel & Campus Infrastructure (Block A, B, C, D + Main Office Ground Floor)
        var hostel = await dbContext.Hostels.FirstOrDefaultAsync();
        if (hostel == null)
        {
            hostel = new Hostel
            {
                Name = "Green View Campus Hostel",
                Address = "128 Knowledge Park, Campus Boulevard",
                ContactPhone = "+91 9876543210",
                ContactEmail = "contact@greenview.com",
                CreatedAt = DateTime.UtcNow
            };
            dbContext.Hostels.Add(hostel);
            await dbContext.SaveChangesAsync();
        }

        // Seed 10 Boys Buildings, 10 Girls Buildings + Main Office Ground Floor
        var blockConfigs = new List<(string Name, string Code, int Floors, bool Lift)>();
        for (int i = 1; i <= 10; i++)
        {
            blockConfigs.Add(($"Boys Building {i}", $"BOYS-B{i:D2}", 4, true));
        }
        for (int i = 1; i <= 10; i++)
        {
            blockConfigs.Add(($"Girls Building {i}", $"GIRLS-G{i:D2}", 4, true));
        }
        blockConfigs.Add(("Main Office & Amenities", "MAIN-OFFICE", 1, false));

        foreach (var cfg in blockConfigs)
        {
            var building = await dbContext.Buildings.FirstOrDefaultAsync(b => b.Code == cfg.Code);
            if (building == null)
            {
                building = new Building
                {
                    HostelId = hostel.Id,
                    Name = cfg.Name,
                    Code = cfg.Code,
                    TotalFloors = cfg.Floors,
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow
                };
                dbContext.Buildings.Add(building);

                // Assign Supervisor to Boys Building 1 and Main Office
                if (supervisorUser != null && (cfg.Code == "BOYS-B01" || cfg.Code == "MAIN-OFFICE"))
                {
                    dbContext.SupervisorBuildings.Add(new SupervisorBuilding
                    {
                        SupervisorUserId = supervisorUser.Id,
                        BuildingId = building.Id,
                        AssignedAt = DateTime.UtcNow
                    });
                }

                // Seed Floors & Rooms
                if (cfg.Code == "MAIN-OFFICE")
                {
                    var gf = new Floor
                    {
                        BuildingId = building.Id,
                        FloorNumber = 0,
                        FloorName = "Ground Floor (Main Office, Gym, Mess & Kitchen)",
                        CreatedAt = DateTime.UtcNow
                    };
                    dbContext.Floors.Add(gf);

                    var officeRoom = new Room
                    {
                        FloorId = gf.Id,
                        RoomNumber = "G-01",
                        Capacity = 4,
                        RoomType = RoomType.AC_SINGLE,
                        MonthlyRent = 0,
                        Status = RoomStatus.AVAILABLE,
                        CreatedAt = DateTime.UtcNow
                    };
                    dbContext.Rooms.Add(officeRoom);
                }
                else
                {
                    // Residential Blocks: 4 Floors, 6 Rooms per floor
                    for (int f = 1; f <= 4; f++)
                    {
                        var floor = new Floor
                        {
                            BuildingId = building.Id,
                            FloorNumber = f,
                            FloorName = $"Floor {f}",
                            CreatedAt = DateTime.UtcNow
                        };
                        dbContext.Floors.Add(floor);

                        for (int r = 1; r <= 6; r++)
                        {
                            var roomNumber = $"{f}0{r}";
                            var room = new Room
                            {
                                FloorId = floor.Id,
                                RoomNumber = roomNumber,
                                Capacity = 2,
                                RoomType = RoomType.AC_DOUBLE,
                                MonthlyRent = 180000.00m,
                                Status = RoomStatus.AVAILABLE,
                                CreatedAt = DateTime.UtcNow
                            };
                            dbContext.Rooms.Add(room);

                            var bedA = new Bed
                            {
                                RoomId = room.Id,
                                BedCode = $"{cfg.Code}-{f:D2}-{roomNumber}-A",
                                BedNumber = "Bed A",
                                Status = BedStatus.AVAILABLE,
                                CreatedAt = DateTime.UtcNow
                            };
                            var bedB = new Bed
                            {
                                RoomId = room.Id,
                                BedCode = $"{cfg.Code}-{f:D2}-{roomNumber}-B",
                                BedNumber = "Bed B",
                                Status = BedStatus.AVAILABLE,
                                CreatedAt = DateTime.UtcNow
                            };
                            dbContext.Beds.AddRange(bedA, bedB);
                        }
                    }
                }
            }
        }
        await dbContext.SaveChangesAsync();

        // Student seeding is intentionally disabled; only the admin adds student entries.
        PersistenceStore.IsEnabled = true;
        PersistenceStore.SaveSnapshot(dbContext);
    }
}
