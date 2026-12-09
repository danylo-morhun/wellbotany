-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "sourceCapturedAt" TIMESTAMP(3),
ADD COLUMN     "sourceClickId" TEXT,
ADD COLUMN     "sourceLanding" TEXT,
ADD COLUMN     "sourceReferrer" TEXT,
ADD COLUMN     "sourceUtmCampaign" TEXT,
ADD COLUMN     "sourceUtmMedium" TEXT,
ADD COLUMN     "sourceUtmSource" TEXT;
