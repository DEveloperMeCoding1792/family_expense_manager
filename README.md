# Family Expense Manager

A private, multi-user, mobile-first financial management platform and Progressive Web App (PWA) designed for real families to replace WhatsApp expense tracking and manual month-end calculations.

## Key Features

- **Multi-Family & Role-Based Access:** Create/join family groups with `ADMIN` and `MEMBER` roles via secure expiring invitations.
- **Unified Financial Ledger:** Track `EXPENSE`, `INCOME`, and `TRANSFER` records in INR (`₹`) using exact PostgreSQL decimal arithmetic (`NUMERIC(12,2)`).
- **Separate Creator, Payer & Beneficiary:** Distinguish who recorded an expense, who paid for it, and who benefited (`HOUSEHOLD` or `PERSONAL` allocations) without double-counting.
- **Configurable Privacy:** Backend-enforced `FAMILY`, `PRIVATE`, and `SELECTED_MEMBERS` visibility rules.
- **Two-Sided Monthly Reporting:** View both **Person-wise Paid** and **Person-wise Spent/Allocated** reports, plus downloadable **PDF** and **CSV** exports.
- **Budgets & Recurring Bills:** Overall and category-level monthly budgets with threshold alerts (80%, 100%) and confirmable recurring occurrences.
- **Mandatory Notifications:** Browser Push via **Firebase Cloud Messaging (FCM)** and transactional emails via **Resend**, driven by a timezone-aware backend scheduler.
- **Installable PWA:** Responsive mobile-first UI installable on Android Chrome and iOS Safari (16.4+) with offline fallback.

## Monorepo Structure

```text
family-expense-manager/
├── frontend/          # Next.js (App Router, TypeScript, Tailwind CSS, shadcn/ui)
├── backend/           # NestJS Modular Monolith (TypeScript, TypeORM, PostgreSQL)
├── docs/              # Architecture, Database ER, API, Notifications, Deployment & Testing docs
├── infrastructure/    # Local PostgreSQL Docker Compose & infra helpers
├── .gitignore
└── README.md
```

Frontend and backend are independently maintainable with separate `package.json`, `tsconfig.json`, and `.env.example` files.

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js `v20+` (verified on `v24.14.0`) and `npm`
- Docker Desktop (for local PostgreSQL) or a free [Supabase](https://supabase.com/) PostgreSQL database

### 2. Start Local PostgreSQL
```powershell
docker compose -f infrastructure/docker-compose.yml up -d
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` in both `backend/` and `frontend/` and fill in your local values:
```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env.local
```
See [docs/ENVIRONMENT_SETUP.md](docs/ENVIRONMENT_SETUP.md) for detailed instructions on every variable.

### 4. Run Backend
```powershell
cd backend
npm install
npm run start:dev
```
Backend API runs at `http://localhost:4000` (Swagger docs at `http://localhost:4000/api/docs`, health check at `http://localhost:4000/api/v1/health`).

### 5. Run Frontend
```powershell
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:3000`.

## Documentation

- [Product Requirements](docs/PRODUCT_REQUIREMENTS.md)
- [Software Architecture](docs/SOFTWARE_ARCHITECTURE.md)
- [Database Design & ER Diagram](docs/DATABASE_DESIGN.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Environment Setup](docs/ENVIRONMENT_SETUP.md)
- [Notification Setup (FCM & Resend)](docs/NOTIFICATION_SETUP.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [Testing Checklist](docs/TESTING_CHECKLIST.md)
