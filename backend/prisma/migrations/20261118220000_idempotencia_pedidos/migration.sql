-- AlterTable
ALTER TABLE "Pedido" ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT;
ALTER TABLE "Pedido" ADD COLUMN IF NOT EXISTS "requestPayloadHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Pedido_idempotencyKey_key" ON "Pedido"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "Pedido_requestPayloadHash_idx" ON "Pedido"("requestPayloadHash");
