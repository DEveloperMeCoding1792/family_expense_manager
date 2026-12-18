import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGoogleAuthToUsers1700000000001 implements MigrationInterface {
  name = 'AddGoogleAuthToUsers1700000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL`);
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN "google_sub" varchar(255)`);
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN "avatar_url" varchar(512)`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_users_google_sub" ON "users" ("google_sub") WHERE "google_sub" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_users_google_sub"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "avatar_url"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "google_sub"`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "password_hash" SET NOT NULL`);
  }
}
