-- CreateTable
CREATE TABLE "dpop_proof_jtis" (
    "jkt" TEXT NOT NULL,
    "jti" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "dpop_proof_jtis_pkey" PRIMARY KEY ("jkt","jti")
);

-- CreateIndex
CREATE INDEX "dpop_proof_jtis_expires_at_idx" ON "dpop_proof_jtis"("expires_at");
