import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(
      `CREATE TYPE "family_group_status_enum" AS ENUM ('ACTIVE', 'ARCHIVED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "family_member_role_enum" AS ENUM ('ADMIN', 'MEMBER')`,
    );
    await queryRunner.query(
      `CREATE TYPE "family_member_status_enum" AS ENUM ('ACTIVE', 'REMOVED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "invitation_status_enum" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'REVOKED', 'EXPIRED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "category_type_enum" AS ENUM ('EXPENSE', 'INCOME')`,
    );
    await queryRunner.query(
      `CREATE TYPE "account_type_enum" AS ENUM ('PERSONAL_CASH', 'SHARED_CASH', 'BANK_ACCOUNT', 'UPI_ACCOUNT', 'CREDIT_CARD', 'WALLET', 'OTHER')`,
    );
    await queryRunner.query(
      `CREATE TYPE "transaction_type_enum" AS ENUM ('EXPENSE', 'INCOME', 'TRANSFER')`,
    );
    await queryRunner.query(
      `CREATE TYPE "expense_scope_enum" AS ENUM ('HOUSEHOLD', 'PERSONAL')`,
    );
    await queryRunner.query(
      `CREATE TYPE "transaction_visibility_enum" AS ENUM ('FAMILY', 'PRIVATE', 'SELECTED_MEMBERS')`,
    );
    await queryRunner.query(
      `CREATE TYPE "transaction_status_enum" AS ENUM ('CONFIRMED', 'PENDING_CONFIRMATION')`,
    );
    await queryRunner.query(
      `CREATE TYPE "allocation_type_enum" AS ENUM ('HOUSEHOLD_EQUAL', 'HOUSEHOLD_CUSTOM', 'HOUSEHOLD_POOL', 'PERSONAL')`,
    );
    await queryRunner.query(
      `CREATE TYPE "recurrence_frequency_enum" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY')`,
    );
    await queryRunner.query(
      `CREATE TYPE "notification_channel_enum" AS ENUM ('PUSH', 'EMAIL')`,
    );
    await queryRunner.query(
      `CREATE TYPE "notification_delivery_status_enum" AS ENUM ('SENT', 'FAILED', 'SKIPPED')`,
    );

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "full_name" varchar(120) NOT NULL,
        "email" varchar(255) NOT NULL,
        "password_hash" varchar(255) NOT NULL,
        "phone" varchar(30),
        "timezone" varchar(64) NOT NULL DEFAULT 'Asia/Kolkata',
        "email_verified_at" timestamptz,
        "email_verification_token_hash" varchar(255),
        "email_verification_expires_at" timestamptz,
        "password_reset_token_hash" varchar(255),
        "password_reset_expires_at" timestamptz,
        "is_platform_admin" boolean NOT NULL DEFAULT false,
        "is_active" boolean NOT NULL DEFAULT true,
        "last_login_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "pk_users" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_users_email" ON "users" ("email")`);

    await queryRunner.query(`
      CREATE TABLE "refresh_tokens" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "token_hash" varchar(255) NOT NULL,
        "user_agent" varchar(512),
        "ip_address" varchar(64),
        "expires_at" timestamptz NOT NULL,
        "revoked_at" timestamptz,
        "replaced_by_token_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_refresh_tokens" PRIMARY KEY ("id"),
        CONSTRAINT "fk_refresh_tokens_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_refresh_tokens_user_id" ON "refresh_tokens" ("user_id")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_refresh_tokens_token_hash" ON "refresh_tokens" ("token_hash")`,
    );

    await queryRunner.query(`
      CREATE TABLE "family_groups" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(120) NOT NULL,
        "description" text,
        "default_currency" varchar(10) NOT NULL DEFAULT 'INR',
        "timezone" varchar(64) NOT NULL DEFAULT 'Asia/Kolkata',
        "created_by_user_id" uuid NOT NULL,
        "status" "family_group_status_enum" NOT NULL DEFAULT 'ACTIVE',
        "default_reminder_time" varchar(5) NOT NULL DEFAULT '21:00',
        "default_budget_thresholds" jsonb NOT NULL DEFAULT '[80, 100]',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "pk_family_groups" PRIMARY KEY ("id"),
        CONSTRAINT "fk_family_groups_created_by" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_family_groups_created_by" ON "family_groups" ("created_by_user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "family_members" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "family_group_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "role" "family_member_role_enum" NOT NULL DEFAULT 'MEMBER',
        "status" "family_member_status_enum" NOT NULL DEFAULT 'ACTIVE',
        "joined_at" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_family_members" PRIMARY KEY ("id"),
        CONSTRAINT "fk_family_members_group" FOREIGN KEY ("family_group_id") REFERENCES "family_groups"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_family_members_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_family_members_group_user" ON "family_members" ("family_group_id", "user_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_family_members_user_id" ON "family_members" ("user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "family_invitations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "family_group_id" uuid NOT NULL,
        "invited_by_user_id" uuid NOT NULL,
        "email" varchar(255),
        "role" "family_member_role_enum" NOT NULL DEFAULT 'MEMBER',
        "token_hash" varchar(255) NOT NULL,
        "invite_code" varchar(32) NOT NULL,
        "status" "invitation_status_enum" NOT NULL DEFAULT 'PENDING',
        "expires_at" timestamptz NOT NULL,
        "accepted_by_user_id" uuid,
        "responded_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_family_invitations" PRIMARY KEY ("id"),
        CONSTRAINT "fk_family_invitations_group" FOREIGN KEY ("family_group_id") REFERENCES "family_groups"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_family_invitations_invited_by" FOREIGN KEY ("invited_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_family_invitations_accepted_by" FOREIGN KEY ("accepted_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_family_invitations_group_status" ON "family_invitations" ("family_group_id", "status")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_family_invitations_token_hash" ON "family_invitations" ("token_hash")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_family_invitations_invite_code" ON "family_invitations" ("invite_code")`,
    );

    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "family_group_id" uuid,
        "name" varchar(100) NOT NULL,
        "slug" varchar(100) NOT NULL,
        "type" "category_type_enum" NOT NULL,
        "icon" varchar(64) NOT NULL DEFAULT 'tag',
        "color" varchar(32) NOT NULL DEFAULT '#1e3a8a',
        "is_system" boolean NOT NULL DEFAULT false,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "pk_categories" PRIMARY KEY ("id"),
        CONSTRAINT "fk_categories_family_group" FOREIGN KEY ("family_group_id") REFERENCES "family_groups"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_categories_family_type" ON "categories" ("family_group_id", "type")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_categories_system_slug" ON "categories" ("slug", "type") WHERE "family_group_id" IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "payment_methods" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "code" varchar(40) NOT NULL,
        "name" varchar(80) NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "sort_order" int NOT NULL DEFAULT 0,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_payment_methods" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_payment_methods_code" ON "payment_methods" ("code")`,
    );

    await queryRunner.query(`
      CREATE TABLE "accounts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "family_group_id" uuid NOT NULL,
        "owner_user_id" uuid,
        "payment_method_id" uuid,
        "name" varchar(100) NOT NULL,
        "account_type" "account_type_enum" NOT NULL,
        "is_shared" boolean NOT NULL DEFAULT false,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "pk_accounts" PRIMARY KEY ("id"),
        CONSTRAINT "fk_accounts_family_group" FOREIGN KEY ("family_group_id") REFERENCES "family_groups"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_accounts_owner_user" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_accounts_payment_method" FOREIGN KEY ("payment_method_id") REFERENCES "payment_methods"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_accounts_family_group_id" ON "accounts" ("family_group_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_accounts_owner_user_id" ON "accounts" ("owner_user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "recurring_transactions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "family_group_id" uuid NOT NULL,
        "created_by_user_id" uuid NOT NULL,
        "paid_by_user_id" uuid NOT NULL,
        "category_id" uuid NOT NULL,
        "payment_method_id" uuid,
        "account_id" uuid,
        "description" varchar(255) NOT NULL,
        "amount" numeric(12,2),
        "is_variable" boolean NOT NULL DEFAULT false,
        "expense_scope" "expense_scope_enum" NOT NULL DEFAULT 'HOUSEHOLD',
        "visibility" "transaction_visibility_enum" NOT NULL DEFAULT 'FAMILY',
        "frequency" "recurrence_frequency_enum" NOT NULL,
        "start_date" date NOT NULL,
        "end_date" date,
        "next_due_date" date NOT NULL,
        "beneficiary_config" jsonb NOT NULL DEFAULT '[]',
        "reminder_enabled" boolean NOT NULL DEFAULT true,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "pk_recurring_transactions" PRIMARY KEY ("id"),
        CONSTRAINT "fk_recurring_family_group" FOREIGN KEY ("family_group_id") REFERENCES "family_groups"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_recurring_created_by" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_recurring_paid_by" FOREIGN KEY ("paid_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_recurring_category" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_recurring_payment_method" FOREIGN KEY ("payment_method_id") REFERENCES "payment_methods"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_recurring_account" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_recurring_family_next_due" ON "recurring_transactions" ("family_group_id", "next_due_date")`,
    );

    await queryRunner.query(`
      CREATE TABLE "transactions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "family_group_id" uuid NOT NULL,
        "transaction_type" "transaction_type_enum" NOT NULL,
        "amount" numeric(12,2) NOT NULL,
        "description" varchar(255) NOT NULL,
        "category_id" uuid,
        "created_by_user_id" uuid NOT NULL,
        "paid_by_user_id" uuid,
        "received_by_user_id" uuid,
        "expense_scope" "expense_scope_enum",
        "visibility" "transaction_visibility_enum" NOT NULL DEFAULT 'FAMILY',
        "expense_date" date NOT NULL,
        "payment_method_id" uuid,
        "account_id" uuid,
        "destination_account_id" uuid,
        "income_source" varchar(120),
        "receipt_storage_key" varchar(512),
        "notes" text,
        "status" "transaction_status_enum" NOT NULL DEFAULT 'CONFIRMED',
        "recurring_transaction_id" uuid,
        "occurrence_date" date,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "pk_transactions" PRIMARY KEY ("id"),
        CONSTRAINT "chk_transactions_amount_positive" CHECK ("amount" > 0),
        CONSTRAINT "fk_transactions_family_group" FOREIGN KEY ("family_group_id") REFERENCES "family_groups"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_transactions_category" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_transactions_created_by" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_transactions_paid_by" FOREIGN KEY ("paid_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_transactions_received_by" FOREIGN KEY ("received_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_transactions_payment_method" FOREIGN KEY ("payment_method_id") REFERENCES "payment_methods"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_transactions_account" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_transactions_destination_account" FOREIGN KEY ("destination_account_id") REFERENCES "accounts"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_transactions_recurring" FOREIGN KEY ("recurring_transaction_id") REFERENCES "recurring_transactions"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_transactions_family_group_id" ON "transactions" ("family_group_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_transactions_expense_date" ON "transactions" ("expense_date")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_transactions_type" ON "transactions" ("transaction_type")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_transactions_paid_by" ON "transactions" ("paid_by_user_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_transactions_category_id" ON "transactions" ("category_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_transactions_visibility" ON "transactions" ("visibility")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_transactions_family_date" ON "transactions" ("family_group_id", "expense_date")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_transactions_recurring_occurrence" ON "transactions" ("recurring_transaction_id", "occurrence_date") WHERE "recurring_transaction_id" IS NOT NULL AND "deleted_at" IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "transaction_allocations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "transaction_id" uuid NOT NULL,
        "beneficiary_user_id" uuid,
        "allocated_amount" numeric(12,2) NOT NULL,
        "allocation_type" "allocation_type_enum" NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_transaction_allocations" PRIMARY KEY ("id"),
        CONSTRAINT "chk_transaction_allocations_non_negative" CHECK ("allocated_amount" >= 0),
        CONSTRAINT "fk_transaction_allocations_tx" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_transaction_allocations_beneficiary" FOREIGN KEY ("beneficiary_user_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_transaction_allocations_tx_id" ON "transaction_allocations" ("transaction_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_transaction_allocations_beneficiary" ON "transaction_allocations" ("beneficiary_user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "transaction_visibility_members" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "transaction_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_transaction_visibility_members" PRIMARY KEY ("id"),
        CONSTRAINT "fk_tx_visibility_members_tx" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_tx_visibility_members_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_tx_visibility_member" ON "transaction_visibility_members" ("transaction_id", "user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "budgets" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "family_group_id" uuid NOT NULL,
        "year" int NOT NULL,
        "month" int NOT NULL,
        "total_limit" numeric(12,2) NOT NULL,
        "alert_thresholds" jsonb NOT NULL DEFAULT '[80, 100]',
        "created_by_user_id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_budgets" PRIMARY KEY ("id"),
        CONSTRAINT "chk_budgets_month_range" CHECK ("month" >= 1 AND "month" <= 12),
        CONSTRAINT "chk_budgets_total_limit_non_negative" CHECK ("total_limit" >= 0),
        CONSTRAINT "fk_budgets_family_group" FOREIGN KEY ("family_group_id") REFERENCES "family_groups"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_budgets_created_by" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_budgets_family_year_month" ON "budgets" ("family_group_id", "year", "month")`,
    );

    await queryRunner.query(`
      CREATE TABLE "category_budgets" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "budget_id" uuid NOT NULL,
        "category_id" uuid NOT NULL,
        "limit_amount" numeric(12,2) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_category_budgets" PRIMARY KEY ("id"),
        CONSTRAINT "chk_category_budgets_limit_non_negative" CHECK ("limit_amount" >= 0),
        CONSTRAINT "fk_category_budgets_budget" FOREIGN KEY ("budget_id") REFERENCES "budgets"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_category_budgets_category" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_category_budgets_budget_category" ON "category_budgets" ("budget_id", "category_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "notification_preferences" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "family_group_id" uuid,
        "push_enabled" boolean NOT NULL DEFAULT true,
        "email_enabled" boolean NOT NULL DEFAULT true,
        "daily_reminder_enabled" boolean NOT NULL DEFAULT true,
        "reminder_time" varchar(5) NOT NULL DEFAULT '21:00',
        "reminder_days" jsonb NOT NULL DEFAULT '[0, 1, 2, 3, 4, 5, 6]',
        "timezone" varchar(64) NOT NULL DEFAULT 'Asia/Kolkata',
        "budget_alerts_enabled" boolean NOT NULL DEFAULT true,
        "monthly_report_alerts_enabled" boolean NOT NULL DEFAULT true,
        "family_activity_alerts_enabled" boolean NOT NULL DEFAULT true,
        "snoozed_until" timestamptz,
        "no_expense_reported_date" date,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_notification_preferences" PRIMARY KEY ("id"),
        CONSTRAINT "fk_notification_prefs_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_notification_prefs_family_group" FOREIGN KEY ("family_group_id") REFERENCES "family_groups"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_notification_prefs_user_family" ON "notification_preferences" ("user_id", "family_group_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "notification_subscriptions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "fcm_token" varchar(512) NOT NULL,
        "device_label" varchar(120),
        "platform" varchar(40),
        "is_active" boolean NOT NULL DEFAULT true,
        "last_used_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_notification_subscriptions" PRIMARY KEY ("id"),
        CONSTRAINT "fk_notification_subs_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_notification_subs_user_active" ON "notification_subscriptions" ("user_id", "is_active")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_notification_subs_fcm_token" ON "notification_subscriptions" ("fcm_token")`,
    );

    await queryRunner.query(`
      CREATE TABLE "notification_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid,
        "family_group_id" uuid,
        "recipient" varchar(255) NOT NULL,
        "event_type" varchar(80) NOT NULL,
        "channel" "notification_channel_enum" NOT NULL,
        "status" "notification_delivery_status_enum" NOT NULL,
        "idempotency_key" varchar(255),
        "provider_message_id" varchar(255),
        "failure_reason" text,
        "delivered_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_notification_logs" PRIMARY KEY ("id"),
        CONSTRAINT "fk_notification_logs_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_notification_logs_family_group" FOREIGN KEY ("family_group_id") REFERENCES "family_groups"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_notification_logs_user_created" ON "notification_logs" ("user_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_notification_logs_status_channel" ON "notification_logs" ("status", "channel")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_notification_logs_idempotency_key" ON "notification_logs" ("idempotency_key")`,
    );

    await queryRunner.query(`
      CREATE TABLE "monthly_reports" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "family_group_id" uuid NOT NULL,
        "year" int NOT NULL,
        "month" int NOT NULL,
        "total_income" numeric(12,2) NOT NULL DEFAULT '0.00',
        "total_expenses" numeric(12,2) NOT NULL DEFAULT '0.00',
        "net_cash_flow" numeric(12,2) NOT NULL DEFAULT '0.00',
        "summary_snapshot" jsonb NOT NULL DEFAULT '{}',
        "pdf_storage_key" varchar(512),
        "needs_regeneration" boolean NOT NULL DEFAULT false,
        "generated_by_user_id" uuid,
        "generated_at" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_monthly_reports" PRIMARY KEY ("id"),
        CONSTRAINT "chk_monthly_reports_month_range" CHECK ("month" >= 1 AND "month" <= 12),
        CONSTRAINT "fk_monthly_reports_family_group" FOREIGN KEY ("family_group_id") REFERENCES "family_groups"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_monthly_reports_generated_by" FOREIGN KEY ("generated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_monthly_reports_family_year_month" ON "monthly_reports" ("family_group_id", "year", "month")`,
    );

    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "family_group_id" uuid,
        "actor_user_id" uuid,
        "action" varchar(100) NOT NULL,
        "entity_type" varchar(80) NOT NULL,
        "entity_id" uuid,
        "metadata" jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_audit_logs" PRIMARY KEY ("id"),
        CONSTRAINT "fk_audit_logs_family_group" FOREIGN KEY ("family_group_id") REFERENCES "family_groups"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_audit_logs_actor_user" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_audit_logs_family_created" ON "audit_logs" ("family_group_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_audit_logs_actor_created" ON "audit_logs" ("actor_user_id", "created_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "audit_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "monthly_reports"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notification_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notification_subscriptions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notification_preferences"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "category_budgets"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "budgets"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction_visibility_members"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction_allocations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transactions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "recurring_transactions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "accounts"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "payment_methods"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "categories"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "family_invitations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "family_members"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "family_groups"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "refresh_tokens"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);

    await queryRunner.query(`DROP TYPE IF EXISTS "notification_delivery_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "notification_channel_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "recurrence_frequency_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "allocation_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "transaction_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "transaction_visibility_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "expense_scope_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "transaction_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "account_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "category_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "invitation_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "family_member_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "family_member_role_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "family_group_status_enum"`);
  }
}
