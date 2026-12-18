-- Bio Planet items keep the 30 % margin floor in the stock sync; the rest are
-- priced at the producer's own site price (owner 2026-12-17). Rows are flagged
-- by a data script after deploy.
ALTER TABLE "ProductVariant" ADD COLUMN "marginFloor" BOOLEAN NOT NULL DEFAULT false;
