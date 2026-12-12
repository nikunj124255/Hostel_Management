# Green View — Commercial Hostel, Flat & PG Operations Platform

Green View is an enterprise-grade Hostel, Flat, and PG Management Platform designed to streamline physical infrastructure management (**Hostel → Building → Floor → Room → Bed → Student**), rent billing operations, mess schedules, maintenance ticketing, and interactive campus map exploration.

---

## 🚀 Key Highlights & Architectural Capabilities

1. **Clean Architecture Backend (.NET 8 C#)**:
   - Separated into `Domain`, `Application`, `Infrastructure`, and `API` layers.
   - Database operations managed via **Entity Framework Core 8** with **PostgreSQL 16**.
   - Concurrency protection: PostgreSQL `xmin` system column mapped to EF Core `RowVersion` on `Bed` entities to guarantee no two residents can ever be double-allocated to the same bed during parallel transactions.

2. **Enterprise Authentication & Refresh Token Rotation**:
   - ASP.NET Core Identity with secure PBKDF2 password hashing.
   - Short-lived JWT Access Tokens (15 mins) + Database-persisted Refresh Token Rotation (7 days).
   - **Security Violation Protection**: If a previously used or revoked refresh token is presented, the system automatically revokes all active tokens for that user family.

3. **Building-Level & Resource Isolation**:
   - Custom `IAuthorizationHandler` (`BuildingAccessHandler`) enforcing building access limits.
   - Prevents Supervisors from accessing unauthorized buildings by manually modifying API IDs or URLs (`403 Forbidden`).

4. **Interactive Campus Map & Real-time Web UI**:
   - **React 18 + TypeScript + Vite** administrative portal (`web-admin`).
   - Interactive SVG/Canvas Floor Grid map rendering dynamic visual state indicators:
     - 🟢 **Green**: Available Bed / Room
     - 🟡 **Yellow**: Partially Occupied Room
     - 🔴 **Red**: Fully Occupied Room / Bed
     - ⬛ **Grey**: Maintenance / Blocked Bed
   - Integrated **SignalR WebSockets** for live state sync across web clients.

5. **Student Mobile Application**:
   - **React Native** cross-platform portal (`student-mobile`) for residents to view assigned bed details, track rent invoices, view daily mess menus, and submit maintenance tickets.

---

## 💻 Tech Stack Summary

| Layer | Technology |
| :--- | :--- |
| **Backend API** | ASP.NET Core 8 Web API / C# |
| **Database & ORM** | PostgreSQL 16 / Entity Framework Core 8 |
| **Authentication** | ASP.NET Core Identity + JWT Bearer Tokens |
| **Real-time Engine**| ASP.NET Core SignalR WebSockets |
| **Web Admin App** | React 18 + TypeScript + Vite + Tailwind/Glassmorphism |
| **Mobile App** | React Native (Expo SDK) + TypeScript |
| **Unit Testing** | xUnit + Moq + EF Core InMemory |

---

## 🛠️ Quick Start & Setup Instructions

### Prerequisites
- [.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js (v18+)](https://nodejs.org/) & `npm`
- [PostgreSQL Database](https://www.postgresql.org/) (optional for local run; auto-seeds in-memory or fallback database)

### 1. Running Backend Web API
```bash
# Build solution
dotnet build HostelManagement.sln

# Run API (Swagger hosted at http://localhost:5000)
dotnet run --project src/HostelManagement.API/HostelManagement.API.csproj --urls=http://localhost:5000
```

### 2. Running Web Admin Portal
```bash
cd web-admin
npm install
npm run dev
```

### 3. Demo Credentials (Auto-Seeded)

| Role | Email | Password | Access Level |
| :--- | :--- | :--- | :--- |
| **System Admin** | `admin@greenview.com` | `Admin@123456` | Global Access across all hostels & financial operations |
| **Supervisor** | `supervisor@greenview.com` | `Supervisor@123456` | Restricted strictly to assigned Block A |
| **Resident Student** | `student@greenview.com` | `Student@123456` | Personal bed, invoices & complaints portal |

---

## 🧪 Running Automated Test Suite
```bash
dotnet test HostelManagement.sln
```
