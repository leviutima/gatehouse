-- AlterTable
ALTER TABLE "realms" ADD COLUMN     "brute_force_protected" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "lockout_duration" INTEGER NOT NULL DEFAULT 900,
ADD COLUMN     "max_login_failures" INTEGER NOT NULL DEFAULT 5;
