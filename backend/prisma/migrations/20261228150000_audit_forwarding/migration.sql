-- CreateTable
CREATE TABLE "audit_forwarding" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL,
    "event_id" UUID NOT NULL,

    CONSTRAINT "audit_forwarding_pkey" PRIMARY KEY ("id")
);
