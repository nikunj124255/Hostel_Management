using System;
using System.Threading.Tasks;
using HostelManagement.Application.Common.Interfaces;
using HostelManagement.Domain.Entities;
using HostelManagement.Domain.Enums;
using HostelManagement.Infrastructure.Identity;
using HostelManagement.Infrastructure.Persistence;
using HostelManagement.Infrastructure.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;

using Microsoft.EntityFrameworkCore.Diagnostics;

namespace HostelManagement.UnitTests;

public class BedAllocationTests
{
    private ApplicationDbContext GetInMemoryDbContext()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .ConfigureWarnings(x => x.Ignore(InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        return new ApplicationDbContext(options);
    }

    private Mock<UserManager<ApplicationUser>> GetMockUserManager()
    {
        var store = new Mock<IUserStore<ApplicationUser>>();
        return new Mock<UserManager<ApplicationUser>>(store.Object, null!, null!, null!, null!, null!, null!, null!, null!);
    }

    [Fact]
    public async Task AssignBedAsync_ShouldAssignStudent_WhenBedIsAvailable()
    {
        // Arrange
        using var dbContext = GetInMemoryDbContext();
        var userManager = GetMockUserManager();
        var service = new BedAllocationService(dbContext, userManager.Object);

        var student = new Student
        {
            Id = Guid.NewGuid(),
            UserId = Guid.NewGuid(),
            RollNumber = "STU-101",
            Status = StudentStatus.ACTIVE
        };
        var bed = new Bed
        {
            Id = Guid.NewGuid(),
            BedCode = "BLD-A-101-A",
            BedNumber = "Bed A",
            Status = BedStatus.AVAILABLE
        };

        dbContext.Students.Add(student);
        dbContext.Beds.Add(bed);
        await dbContext.SaveChangesAsync();

        var request = new AssignBedRequestDto(bed.Id, student.Id, 8500m, "Initial allocation");

        // Act
        var result = await service.AssignBedAsync(request, Guid.NewGuid());

        // Assert
        Assert.NotNull(result);
        Assert.Equal(bed.Id, result.BedId);
        Assert.Equal(student.Id, result.StudentId);
        Assert.Equal(BedStatus.OCCUPIED, bed.Status);
        Assert.Equal(student.Id, bed.CurrentStudentId);
        Assert.Equal(bed.Id, student.AssignedBedId);
    }

    [Fact]
    public async Task AssignBedAsync_ShouldThrowException_WhenBedIsAlreadyOccupied()
    {
        // Arrange
        using var dbContext = GetInMemoryDbContext();
        var userManager = GetMockUserManager();
        var service = new BedAllocationService(dbContext, userManager.Object);

        var student1 = new Student { Id = Guid.NewGuid(), UserId = Guid.NewGuid(), RollNumber = "STU-101" };
        var student2 = new Student { Id = Guid.NewGuid(), UserId = Guid.NewGuid(), RollNumber = "STU-102" };
        var bed = new Bed
        {
            Id = Guid.NewGuid(),
            BedCode = "BLD-A-101-A",
            Status = BedStatus.OCCUPIED,
            CurrentStudentId = student1.Id
        };

        dbContext.Students.AddRange(student1, student2);
        dbContext.Beds.Add(bed);
        await dbContext.SaveChangesAsync();

        var request = new AssignBedRequestDto(bed.Id, student2.Id, 8500m, "Double assignment attempt");

        // Act & Assert
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.AssignBedAsync(request, Guid.NewGuid()));
    }
}
