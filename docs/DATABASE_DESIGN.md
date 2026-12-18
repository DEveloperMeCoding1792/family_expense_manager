# Database Design — Family Expense Manager

## 1. Design Principles
- **Primary Keys:** UUID v4 (`uuid`) on all tables.
- **Monetary Precision:** `NUMERIC(12, 2)` for all amounts (supports up to ₹9,999,999,999.99 with exact arithmetic).
- **Soft Deletion:** Financial and user-referenced records (`users`, `transactions`, `categories`, `accounts`) use `deleted_at` timestamps to preserve historical integrity.
- **Indexes:** Composite and single-column indexes on `family_group_id`, `expense_date`, `transaction_type`, `paid_by_user_id`, `category_id`, and `visibility`.

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "owns"
    users ||--o{ family_members : "joins"
    family_groups ||--o{ family_members : "has"
    family_groups ||--o{ family_invitations : "issues"
    family_groups ||--o{ categories : "defines"
    family_groups ||--o{ accounts : "holds"
    family_groups ||--o{ transactions : "records"
    categories ||--o{ transactions : "classifies"
    payment_methods ||--o{ transactions : "uses"
    accounts ||--o{ transactions : "debited_or_credited"
    transactions ||--o{ transaction_allocations : "splits_to"
    users ||--o{ transaction_allocations : "benefits"
    family_groups ||--o{ budgets : "plans"
    budgets ||--o{ category_budgets : "breaks_down"
    categories ||--o{ category_budgets : "caps"
    family_groups ||--o{ recurring_transactions : "schedules"
    users ||--o{ notification_preferences : "configures"
    users ||--o{ notification_subscriptions : "registers_devices"
    users ||--o{ notification_logs : "receives"
    family_groups ||--o{ monthly_reports : "generates"
    family_groups ||--o{ audit_logs : "tracks"
```

## 3. Core Tables Overview (19 Relational Tables)
All entities are implemented under `backend/src/database/entities/` with initial reversible migration `backend/src/database/migrations/1700000000000-InitialSchema.ts` and idempotent system seeding in `backend/src/database/seeds/system-seed.service.ts`.

1. `users` — Credentials (`password_hash`), email verification, reset tokens, `timezone` (`Asia/Kolkata`), `is_platform_admin`, `deleted_at`.
2. `refresh_tokens` — Hashed refresh tokens, device metadata, `expires_at`, `revoked_at`.
3. `family_groups` — `name`, `description`, `default_currency` (`INR`), `timezone` (`Asia/Kolkata`), `created_by_user_id`, `status`.
4. `family_members` — Unique `(family_group_id, user_id)`, `role` (`ADMIN` | `MEMBER`), `joined_at`, `status`.
5. `family_invitations` — `token_hash`, `invite_code`, `email`, `role`, `expires_at`, `status` (`PENDING` | `ACCEPTED` | `REJECTED` | `REVOKED` | `EXPIRED`).
6. `categories` — `family_group_id` (nullable for system defaults), `name`, `type` (`EXPENSE` | `INCOME`), `icon`, `color`, `is_system`, `is_active`.
7. `payment_methods` — `code` (`CASH`, `UPI`, `BANK_TRANSFER`, `DEBIT_CARD`, `CREDIT_CARD`, `WALLET`, `OTHER`), `name`.
8. `accounts` — `family_group_id`, `owner_user_id` (nullable if shared), `name`, `account_type`, `payment_method_id`, `is_shared`, `is_active`.
9. `transactions` — Unified `EXPENSE` | `INCOME` | `TRANSFER`: `amount`, `description`, `category_id`, `created_by_user_id`, `paid_by_user_id`, `received_by_user_id`, `expense_scope` (`HOUSEHOLD` | `PERSONAL`), `visibility` (`FAMILY` | `PRIVATE` | `SELECTED_MEMBERS`), `expense_date`, `payment_method_id`, `account_id`, `destination_account_id`, `receipt_storage_key`, `notes`, `status` (`CONFIRMED` | `PENDING_CONFIRMATION`), `recurring_transaction_id`, `occurrence_date`, `deleted_at`.
10. `transaction_allocations` — `transaction_id`, `beneficiary_user_id` (nullable for unsplit household pool), `allocated_amount`, `allocation_type` (`HOUSEHOLD_EQUAL` | `HOUSEHOLD_CUSTOM` | `HOUSEHOLD_POOL` | `PERSONAL`).
11. `transaction_visibility_members` — Join table `(transaction_id, user_id)` for `SELECTED_MEMBERS` visibility.
12. `recurring_transactions` — `description`, `amount` (nullable if variable), `is_variable`, `category_id`, `frequency` (`DAILY` | `WEEKLY` | `MONTHLY` | `YEARLY`), `start_date`, `end_date`, `next_due_date`, `paid_by_user_id`, `beneficiary_config`, `is_active`.
13. `budgets` — Unique `(family_group_id, year, month)`, `total_limit`, `alert_thresholds` (`[80, 100]`).
14. `category_budgets` — Unique `(budget_id, category_id)`, `limit_amount`.
15. `notification_preferences` — `user_id`, `family_group_id` (nullable), `push_enabled`, `email_enabled`, `daily_reminder_enabled`, `reminder_time`, `reminder_days`, `timezone`, `budget_alerts_enabled`, `monthly_report_alerts_enabled`, `snoozed_until`, `no_expense_reported_date`.
16. `notification_subscriptions` — `user_id`, `fcm_token`, `device_label`, `platform`, `is_active`, `last_used_at`.
17. `notification_logs` — `user_id`, `family_group_id`, `recipient`, `event_type`, `channel` (`PUSH` | `EMAIL`), `status` (`SENT` | `FAILED` | `SKIPPED`), `idempotency_key`, `provider_message_id`, `failure_reason`, `delivered_at`.
18. `monthly_reports` — Unique `(family_group_id, year, month)`, `total_income`, `total_expenses`, `net_cash_flow`, `summary_snapshot` (jsonb), `pdf_storage_key`, `needs_regeneration`, `generated_at`.
19. `audit_logs` — `family_group_id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, `metadata`, `created_at`.

## 4. Financial Calculation Rules (Zero Double-Counting)
- **Total Family Expenditure:** Sum of `transactions.amount` where `transaction_type = 'EXPENSE'` and `status = 'CONFIRMED'` and `deleted_at IS NULL`.
- **Report A (Person-wise Paid):** Sum of `transactions.amount` grouped by `paid_by_user_id` for `EXPENSE` transactions.
- **Report B (Person-wise Spent / Allocated):** Sum of `transaction_allocations.allocated_amount` grouped by `beneficiary_user_id` (and household pool where unallocated to a specific person). Because `SUM(transaction_allocations.allocated_amount)` equals `transactions.amount` for every allocated transaction, totals reconcile 1:1 with **Total Family Expenditure**.
