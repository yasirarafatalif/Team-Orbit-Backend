-- CreateEnum
CREATE TYPE "TeamMemberStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- AlterTable
ALTER TABLE "TeamMember" ADD COLUMN     "status" "TeamMemberStatus" NOT NULL DEFAULT 'ACTIVE';
