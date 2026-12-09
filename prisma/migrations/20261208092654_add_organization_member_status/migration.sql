-- CreateEnum
CREATE TYPE "OrganizationMemberStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DELETED');

-- AlterTable
ALTER TABLE "organization_members" ADD COLUMN     "status" "OrganizationMemberStatus" NOT NULL DEFAULT 'ACTIVE';
