# API Endpoints Specification — Green View

All endpoints are prefixed with `/api/v1` and require JWT Bearer Authentication header unless specified otherwise (`Authorization: Bearer <token>`).

## Authentication (`/api/v1/auth`)
- `POST /api/v1/auth/login` → Login credentials, returns JWT Access Token + Refresh Token.
- `POST /api/v1/auth/refresh` → Rotates refresh token & returns new access token.
- `POST /api/v1/auth/logout` → Revokes current refresh token.
- `POST /api/v1/auth/register` → `[Authorize(Roles = "ADMIN")]` Registers new system user.
- `GET /api/v1/auth/me` → Returns logged-in user profile & assigned building claims.

## Infrastructure & Interactive Map (`/api/v1/infrastructure`)
- `GET /api/v1/infrastructure/hostels` → List hostels & buildings.
- `GET /api/v1/infrastructure/buildings/{buildingId}` → `[Authorize(Policy = "BuildingAccess")]` Building details.
- `GET /api/v1/infrastructure/buildings/{buildingId}/map` → `[Authorize(Policy = "BuildingAccess")]` Interactive Map hierarchy tree.
- `POST /api/v1/infrastructure/rooms` → `[Authorize(Roles = "ADMIN")]` Add room.
- `PUT /api/v1/infrastructure/beds/{bedId}/status` → Update bed status (`AVAILABLE`, `MAINTENANCE`, `BLOCKED`).

## Bed Allocation Engine (`/api/v1/allocations`)
- `POST /api/v1/allocations/assign` → Assign student to bed inside concurrency transaction.
- `POST /api/v1/allocations/transfer` → Transfer student to new bed & vacate previous bed.
- `POST /api/v1/allocations/vacate` → Vacate bed & mark student check-out.

## Rent Billing (`/api/v1/billing`)
- `POST /api/v1/billing/invoices/generate` → `[Authorize(Roles = "ADMIN")]` Batch generate monthly rent invoices.
- `GET /api/v1/billing/student/{studentId}/invoices` → Student billing history.
- `POST /api/v1/billing/payments` → Record payment receipt.
- `GET /api/v1/billing/summary` → Financial overview metrics.
