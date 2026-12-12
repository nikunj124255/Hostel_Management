using System;
using System.Threading;
using System.Threading.Tasks;
using HostelManagement.Domain.Entities;
using HostelManagement.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace HostelManagement.Infrastructure.Persistence;

public class ApplicationDbContext : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<Hostel> Hostels => Set<Hostel>();
    public DbSet<Building> Buildings => Set<Building>();
    public DbSet<Floor> Floors => Set<Floor>();
    public DbSet<Room> Rooms => Set<Room>();
    public DbSet<Bed> Beds => Set<Bed>();
    public DbSet<Student> Students => Set<Student>();
    public DbSet<SupervisorBuilding> SupervisorBuildings => Set<SupervisorBuilding>();
    public DbSet<RoomAssignment> RoomAssignments => Set<RoomAssignment>();
    public DbSet<RentInvoice> RentInvoices => Set<RentInvoice>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<ServiceRequest> ServiceRequests => Set<ServiceRequest>();
    public DbSet<MessMenu> MessMenus => Set<MessMenu>();
    public DbSet<Announcement> Announcements => Set<Announcement>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // Building configurations
        builder.Entity<Building>(entity =>
        {
            entity.HasIndex(e => e.Code).IsUnique();
            entity.HasOne(e => e.Hostel)
                  .WithMany(h => h.Buildings)
                  .HasForeignKey(e => e.HostelId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // Floor configurations
        builder.Entity<Floor>(entity =>
        {
            entity.HasIndex(e => new { e.BuildingId, e.FloorNumber }).IsUnique();
            entity.HasOne(e => e.Building)
                  .WithMany(b => b.Floors)
                  .HasForeignKey(e => e.BuildingId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // Room configurations
        builder.Entity<Room>(entity =>
        {
            entity.HasIndex(e => new { e.FloorId, e.RoomNumber }).IsUnique();
            entity.HasOne(e => e.Floor)
                  .WithMany(f => f.Rooms)
                  .HasForeignKey(e => e.FloorId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // Bed configurations with PostgreSQL xmin concurrency token
        builder.Entity<Bed>(entity =>
        {
            entity.HasIndex(e => e.BedCode).IsUnique();
            entity.HasOne(e => e.Room)
                  .WithMany(r => r.Beds)
                  .HasForeignKey(e => e.RoomId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.CurrentStudent)
                  .WithOne(s => s.AssignedBed)
                  .HasForeignKey<Student>(s => s.AssignedBedId)
                  .OnDelete(DeleteBehavior.SetNull);

            // Concurrency token mapping for PostgreSQL xmin system column
            entity.Property(e => e.RowVersion)
                  .IsRowVersion();
        });

        // Student configurations
        builder.Entity<Student>(entity =>
        {
            entity.HasIndex(e => e.RollNumber).IsUnique();
            entity.HasIndex(e => e.UserId).IsUnique();
        });

        // SupervisorBuilding configurations
        builder.Entity<SupervisorBuilding>(entity =>
        {
            entity.HasIndex(e => new { e.SupervisorUserId, e.BuildingId }).IsUnique();
            entity.HasOne(e => e.Building)
                  .WithMany(b => b.SupervisorAssignments)
                  .HasForeignKey(e => e.BuildingId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // RoomAssignment configurations
        builder.Entity<RoomAssignment>(entity =>
        {
            entity.HasOne(e => e.Bed)
                  .WithMany(b => b.Assignments)
                  .HasForeignKey(e => e.BedId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.Student)
                  .WithMany(s => s.Assignments)
                  .HasForeignKey(e => e.StudentId)
                  .OnDelete(DeleteBehavior.Restrict);
        });

        // RentInvoice configurations
        builder.Entity<RentInvoice>(entity =>
        {
            entity.HasIndex(e => e.InvoiceNumber).IsUnique();
            entity.HasOne(e => e.Student)
                  .WithMany(s => s.Invoices)
                  .HasForeignKey(e => e.StudentId)
                  .OnDelete(DeleteBehavior.Restrict);
        });

        // Payment configurations
        builder.Entity<Payment>(entity =>
        {
            entity.HasIndex(e => e.ReceiptNumber).IsUnique();
            entity.HasOne(e => e.RentInvoice)
                  .WithMany(r => r.Payments)
                  .HasForeignKey(e => e.RentInvoiceId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // RefreshToken configurations
        builder.Entity<RefreshToken>(entity =>
        {
            entity.HasIndex(e => e.TokenHash).IsUnique();
            entity.HasIndex(e => e.UserId);
        });
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        var result = base.SaveChanges(acceptAllChangesOnSuccess);
        PersistenceStore.SaveSnapshot(this);
        return result;
    }

    public override async Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        var result = await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        PersistenceStore.SaveSnapshot(this);
        return result;
    }
}
