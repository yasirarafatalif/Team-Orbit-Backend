/*
  Warnings:

  - A unique constraint covering the columns `[tokenHash]` on the table `OrganizationInvitation` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `tokenHash` to the `OrganizationInvitation` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "OrganizationInvitation" ADD COLUMN     "tokenHash" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "OrganizationInvitation_tokenHash_key" ON "OrganizationInvitation"("tokenHash");
