-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "rankScore" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Product_rankScore_idx" ON "Product"("rankScore");
