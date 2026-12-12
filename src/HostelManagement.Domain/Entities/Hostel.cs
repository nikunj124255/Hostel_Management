using System;
using System.Collections.Generic;
using HostelManagement.Domain.Common;

namespace HostelManagement.Domain.Entities;

public class Hostel : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string ContactPhone { get; set; } = string.Empty;
    public string ContactEmail { get; set; } = string.Empty;

    public ICollection<Building> Buildings { get; set; } = new List<Building>();
}
