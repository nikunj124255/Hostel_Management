# Database Schema & Data Dictionary — Green View

The database schema is designed for PostgreSQL using Entity Framework Core 8 Code-First migrations.

## Physical Hierarchy Entity Schema

```text
Hostel
 └── Building (FK HostelId)
      └── Floor (FK BuildingId)
           └── Room (FK FloorId)
                └── Bed (FK RoomId, Concurrency Token: RowVersion/xmin)
                     └── CurrentStudent (FK CurrentStudentId)
```

### 1. `Beds` Table
- `Id` (uuid, PK)
- `RoomId` (uuid, FK to `Rooms`)
- `BedCode` (varchar, Unique Index e.g. `BLD-A-01-101-A`)
- `BedNumber` (varchar e.g. `Bed A`)
- `Status` (enum: `AVAILABLE`, `OCCUPIED`, `MAINTENANCE`, `BLOCKED`)
- `CurrentStudentId` (uuid nullable, FK to `Students`)
- `RowVersion` (uint, PostgreSQL xmin concurrency token)

### 2. `RoomAssignments` Table (Historical Log)
- `Id` (uuid, PK)
- `BedId` (uuid, FK)
- `StudentId` (uuid, FK)
- `AssignedDate` (timestamp)
- `VacatedDate` (timestamp nullable)
- `MonthlyRentAmount` (decimal)
- `AssignmentType` (enum: `INITIAL`, `TRANSFER`, `VACATED`)
- `Remarks` (text)
- `AssignedByUserId` (uuid)

### 3. `RentInvoices` & `Payments` Tables
- `RentInvoice`: `Id`, `StudentId`, `BedId`, `BillingMonth`, `BillingYear`, `TotalAmount`, `PaidAmount`, `DueDate`, `Status`, `InvoiceNumber`.
- `Payment`: `Id`, `RentInvoiceId`, `Amount`, `PaymentDate`, `PaymentMode`, `TransactionReference`, `ReceiptNumber`, `ProcessedByUserId`.
