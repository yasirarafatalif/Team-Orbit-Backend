/*
  Warnings:

  - You are about to drop the column `teamId` on the `projects` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[organizationId,slug]` on the table `projects` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `createdBy` to the `projects` table without a default value. This is not possible if the table is not empty.
  - Added the required column `slug` to the `projects` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "ProjectPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "ProjectMemberRole" AS ENUM ('PROJECT_MANAGER', 'PROJECT_MEMBER', 'PROJECT_VIEWER');

-- DropIndex
DROP INDEX "projects_organizationId_key";

-- AlterTable
ALTER TABLE "projects" DROP COLUMN "teamId",
ADD COLUMN     "coverImage" TEXT,
ADD COLUMN     "createdBy" TEXT NOT NULL,
ADD COLUMN     "priority" "ProjectPriority" NOT NULL DEFAULT 'MEDIUM',
ADD COLUMN     "slug" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "projects_organizationId_idx" ON "projects"("organizationId");

-- CreateIndex
CREATE INDEX "projects_organizationId_status_idx" ON "projects"("organizationId", "status");

-- CreateIndex
CREATE INDEX "projects_organizationId_priority_idx" ON "projects"("organizationId", "priority");

-- CreateIndex
CREATE INDEX "projects_createdBy_idx" ON "projects"("createdBy");

-- CreateIndex
CREATE INDEX "projects_deletedAt_idx" ON "projects"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "projects_organizationId_slug_key" ON "projects"("organizationId", "slug");

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
