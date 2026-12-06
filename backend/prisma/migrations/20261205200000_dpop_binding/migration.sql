-- AlterTable
ALTER TABLE "clients" ADD COLUMN     "require_dpop" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "refresh_tokens" ADD COLUMN     "dpop_jkt" TEXT;
