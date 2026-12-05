-- AlterTable
ALTER TABLE "refresh_tokens" ADD COLUMN     "access_token_expires_at" TIMESTAMPTZ,
ADD COLUMN     "access_token_jti" TEXT;
