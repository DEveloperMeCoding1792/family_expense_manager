# Testing Checklist — Family Expense Manager

## 1. Automated Backend Tests (Jest)
- [ ] Health endpoint & DB connectivity
- [ ] Auth: Register, login, refresh token rotation, logout, email verification, password reset, account deletion
- [ ] Family & RBAC: Family creation, invitations (create/accept/reject/revoke/expiry), cross-family isolation (`403 Forbidden`)
- [ ] Transactions: Expense, income, transfer (excluded from totals), backdating, soft delete, duplicate warning
- [ ] Privacy: `FAMILY`, `PRIVATE`, and `SELECTED_MEMBERS` enforced at backend query level
- [ ] **Critical Financial Calculation Suite (Zero Double-Counting):**
  - Brother pays ₹2,000 (household groceries) + Sahil pays ₹500 (Mother's medicine) + Mother pays ₹1,000 (Mother's personal shopping)
  - Total family expenditure = `₹3,500.00`
  - Paid totals: Brother `₹2,000.00`, Sahil `₹500.00`, Mother `₹1,000.00`
  - Beneficiary allocations: Household groceries `₹2,000.00`, Mother `₹1,500.00`
- [ ] Budgets: Monthly & category totals, 80% & 100% threshold alerts without duplicate firing
- [ ] Recurring transactions: Pending occurrence generation, variable bill confirmation
- [ ] Reports & Exports: PDF generation, CSV export, historical edit marking report for regeneration
- [ ] Notifications & Scheduler: FCM token upsert/revocation, Resend delivery error logging, timezone-aware daily reminder completion logic

## 2. Automated Frontend Tests
- [ ] Login & registration validation (Zod + React Hook Form)
- [ ] Expense creation & edit forms (creator/payer/beneficiary split UI)
- [ ] Transaction filters & search
- [ ] Dashboard & report calculations rendering
- [ ] Notification settings & error state rendering when unconfigured
- [ ] Mobile viewport layout checks

## 3. Manual Acceptance & PWA Verification
- [ ] Installable on Android Chrome and iOS Safari (Add to Home Screen)
- [ ] Offline fallback page renders when offline
- [ ] Real Push notification received on browser after explicit opt-in
- [ ] Real Email received via Resend for invitation / test email / monthly report
