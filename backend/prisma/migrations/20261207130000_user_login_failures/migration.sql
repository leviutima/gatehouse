-- AlterTable
ALTER TABLE "users" ADD COLUMN     "last_login_failure_at" TIMESTAMPTZ,
ADD COLUMN     "locked_until" TIMESTAMPTZ,
ADD COLUMN     "login_failures" INTEGER NOT NULL DEFAULT 0;
