# Software Architecture — Family Expense Manager

## 1. Architectural Pattern
**Family Expense Manager** uses a **Client–Server Modular Monolith** inside a clean monorepo:
- **Frontend (`frontend/`):** Next.js (App Router, React, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form, Zod, Recharts).
- **Backend (`backend/`):** NestJS (TypeScript, REST APIs, Swagger/OpenAPI, TypeORM, Class-Validator, `@nestjs/schedule`).
- **Database:** PostgreSQL (UUID primary keys, `NUMERIC(12,2)` monetary columns, ACID transactions).
- **External Managed Services:** Supabase Storage (private receipts & PDFs), Firebase Cloud Messaging (browser push), Resend (transactional email).

## 2. Backend Module Boundaries
The NestJS backend is divided into 18 cohesive domain modules:
1. `AuthModule` — Registration, login, JWT access + rotating refresh tokens, verification, password reset.
2. `UsersModule` — Profile, timezone, session management, account deletion, platform-admin endpoints.
3. `FamiliesModule` — Family group settings, status, summary.
4. `MembersModule` — Membership list, role changes, removal, RBAC guards.
5. `InvitationsModule` — Secure token generation, email dispatch, acceptance/rejection/revocation.
6. `CategoriesModule` — System & family custom categories, soft deactivation.
7. `PaymentMethodsModule` — Standard payment methods (Cash, UPI, Bank Transfer, Cards, Wallet).
8. `AccountsModule` — Family & personal account labels (never storing banking credentials).
9. `TransactionsModule` — Unified `EXPENSE`/`INCOME`/`TRANSFER`, allocations, duplicate checks, visibility enforcement.
10. `BudgetsModule` — Overall & category monthly budgets, threshold evaluation.
11. `RecurringTransactionsModule` — Recurring schedules and confirmable pending occurrences.
12. `DashboardModule` — Aggregated monthly KPIs and chart datasets.
13. `ReportsModule` — Person-wise paid/spent calculations, PDF/CSV generation, regeneration tracking.
14. `NotificationsModule` — Preferences, FCM device tokens, push delivery, notification logs.
15. `EmailModule` — Resend client, responsive HTML templates, idempotency & retry handling.
16. `UploadsModule` — Private Supabase Storage uploads & short-lived signed download URLs.
17. `SchedulerModule` — Cron jobs (daily reminders, budget checks, monthly reports, recurring items, cleanups).
18. `AuditModule` — Immutable audit log for sensitive and administrative actions.

## 3. Core Cross-Cutting Design Rules
- **No Floating-Point Money Math:** Monetary calculations convert decimal strings/numbers into integer **paise** (minor units, `1 INR = 100 paise`) or PostgreSQL `NUMERIC` sums before formatting back to 2 decimals.
- **Zero-Trust Authorization:** Controllers extract `userId` strictly from the verified JWT payload. Every family-scoped request validates active membership in `family_members` and applies role + record-level visibility checks in the service/query layer.
- **Thin Controllers, Transactional Services:** Multi-table writes (e.g., creating a transaction + allocations + audit log) wrap in a TypeORM `QueryRunner` / `EntityManager` transaction.
- **No Fake Integrations:** External providers return explicit configuration/delivery errors if credentials are missing or rejected, logged in `notification_logs`.
