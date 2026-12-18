# API Documentation — Family Expense Manager

## 1. Conventions
- **Base URL:** `/api/v1`
- **Interactive Swagger UI:** `http://localhost:4000/api/docs` (available when backend runs in development/configured environments)
- **Authentication:** `Authorization: Bearer <accessToken>`
- **Content-Type:** `application/json` (or `multipart/form-data` for receipt uploads)
- **Standard Error Shape:**
  ```json
  {
    "statusCode": 400,
    "message": "Validation failed",
    "error": "Bad Request",
    "timestamp": "2026-12-16T12:00:00.000Z",
    "path": "/api/v1/transactions"
  }
  ```

## 2. Planned Route Groups
- **Health:** `GET /api/v1/health` (verifies API + PostgreSQL connectivity)
- **Auth:** `/api/v1/auth/*` (register, login, refresh, logout, verify-email, forgot-password, reset-password)
- **Users:** `/api/v1/users/*` (me, profile, sessions, delete-account)
- **Families & Members:** `/api/v1/families/*` (CRUD, members, roles, audit logs)
- **Invitations:** `/api/v1/invitations/*` (create, list, revoke, accept, reject)
- **Categories, Payment Methods & Accounts:** `/api/v1/families/:familyId/categories`, `/payment-methods`, `/accounts`
- **Transactions & Receipts:** `/api/v1/families/:familyId/transactions` (create, list/filter/search, update, soft-delete, duplicate-check, receipt upload & signed download URL)
- **Budgets & Recurring:** `/api/v1/families/:familyId/budgets`, `/recurring-transactions`
- **Dashboard, Reports & Analytics:** `/api/v1/families/:familyId/dashboard`, `/reports`, `/reports/:id/pdf`, `/reports/export.csv`, `/analytics`
- **Notifications:** `/api/v1/notifications/*` (preferences, FCM token registration/revocation, test-push, test-email, logs, daily-reminder action)
- **Platform Admin:** `/api/v1/admin/*` (platform stats, families, users, failed emails/pushes, scheduler job statuses)

> Detailed request/response DTO schemas are automatically published to Swagger via `@nestjs/swagger` decorators as each module is implemented.
