# Product Requirements — Family Expense Manager

## 1. Product Vision & Objective
**Family Expense Manager** is a private, multi-user, mobile-first web application and Progressive Web App (PWA) designed to replace WhatsApp-based expense messages and manual month-end calculations.

## 2. Finalized Product Decisions
| Decision | Specification |
| :--- | :--- |
| **Platform** | Responsive Web App + Installable PWA (no Play Store publication required) |
| **Currency** | INR (`₹`) stored with exact 2-decimal precision (`NUMERIC(12,2)`) |
| **Default Timezone** | `Asia/Kolkata` |
| **Reporting Period** | Calendar month (1st to last day of month) |
| **Expense Scope** | `HOUSEHOLD` and `PERSONAL` |
| **Financial Tracking** | `EXPENSE`, `INCOME`, and `TRANSFER` (transfers excluded from income/expense totals) |
| **Privacy** | Configurable per transaction (`FAMILY`, `PRIVATE`, `SELECTED_MEMBERS`) enforced on backend |
| **Monthly Reporting** | Both **Person-wise Paid** (`paidByUserId`) and **Person-wise Spent** (`transaction_allocations`) |
| **Notifications** | Browser Push (FCM) and Email (Resend) — both mandatory |
| **Language** | English (initial release) |
| **Architecture** | Modular Monolithic Backend (NestJS) + Next.js App Router Frontend |

## 3. User Roles & Permissions
The platform supports unlimited families and unlimited users (illustratively starting with a 5-member household: 1 Administrator + 4 Members).

### Family Roles
- **`ADMIN`:** Manage family settings, invite/remove members, manage roles, manage categories & budgets, view/correct all family records, manage group notification defaults, generate/download reports, view audit history.
- **`MEMBER`:** Add expenses/income/transfers, view permitted records (respecting visibility settings), edit/delete their own records, view permitted reports, manage personal notification preferences.

### Platform Admin
- Separate flag/role (`isPlatformAdmin`) isolated from regular family admins to monitor platform health, families, users, notification delivery logs, and background job status.

## 4. Core Functional Modules
1. **Authentication & Account Lifecycle:** Register, login, refresh-token rotation, logout, email verification, password reset, profile management, session management, account deletion.
2. **Family Groups & Invitations:** Create families, generate expiring invitation tokens/links/codes, email invites, accept/reject/revoke invitations, audit trail.
3. **Unified Transaction Ledger:** Separate creator, payer, and beneficiaries; equal or custom household allocations; backdated transactions; soft deletes; duplicate transaction warnings; receipt attachments; search, filter, sort, pagination.
4. **Categories, Payment Methods & Accounts:** 18 default expense categories + 5 default income categories + custom categories; payment methods & account labels (no sensitive banking PINs/CVVs/passwords).
5. **Monthly Budgets & Recurring Expenses:** Overall + category monthly budgets with 80%/100% threshold alerts; recurring templates creating confirmable pending occurrences (supporting variable bills).
6. **Dashboard, Reports & Analytics:** Live monthly metrics, Recharts visualizations, PDF & CSV exports, period-over-period comparisons, historical report regeneration tracking.
7. **Notifications & Automated Scheduler:** Timezone-aware daily reminders ("Add expense", "No expense today", "Remind me later"), budget threshold alerts, 1st-of-month automated report generation & delivery.
8. **PWA & Security:** Web App Manifest, Service Worker (without caching sensitive financial API responses), offline fallback, signed storage URLs, rate limiting, and audit logs.

## 5. Master Implementation Checklist
- [x] Phase 1: Project Initialization & Documentation
- [x] Phase 2: Database Schema, Migrations & Seeds (Pending live DB execution once Docker/Supabase is connected)
- [x] Phase 3: Authentication & Session Management (Google Sign-In + Email/Password + Refresh Token Rotation)
- [x] Phase 4: Family Groups, Invitations & RBAC Guards
- [x] Phase 5: UI/UX Design System & Responsive Navigation
- [x] Phase 6: Categories, Payment Methods & Accounts
- [x] Phase 7: Unified Transactions, Allocations, Visibility & Receipts
- [x] Phase 8: Dashboard & Person-Wise Reporting + Financial Tests
- [x] Phase 9: Monthly Budgets & Recurring Expenses
- [x] Phase 10: Push Notifications (FCM) & Transactional Email (Resend)
- [x] Phase 11: Automated Scheduler, PDF/CSV Reports & Analytics
- [x] Phase 12: PWA, Platform Admin, Security Hardening & Production Deployment Configs (Pending user's free cloud account keys & live smoke test)
