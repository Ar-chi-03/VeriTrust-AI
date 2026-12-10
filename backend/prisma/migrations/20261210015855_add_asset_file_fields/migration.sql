-- AlterTable
ALTER TABLE "Asset" ADD COLUMN     "filePath" TEXT,
ADD COLUMN     "mimeType" TEXT,
ADD COLUMN     "sha256" TEXT,
ADD COLUMN     "size" INTEGER;
