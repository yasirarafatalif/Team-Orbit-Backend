
import httpStatus from "http-status";

import {
    OrganizationMemberRole,
    OrganizationMemberStatus,
    Prisma,
    Role,
} from "../../generated/prisma/client";

import { AppError } from "./AppError";

type DatabaseClient = Prisma.TransactionClient;

export const checkOrganizationAdminPermission = async (
    db: DatabaseClient,
    organizationId: string,
    userId: string,
    userRole: Role
) => {
    // Super Admin has full access
    if (userRole === Role.SUPER_ADMIN) return;

    // Find organization membership
    const membership = await db.organizationMember.findFirst({
        where: {
            organizationId,
            userId,
            status: OrganizationMemberStatus.ACTIVE,
        },
    });

    if (!membership) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "You are not an active member of this organization"
        );
    }

    // Allowed organization roles
    const allowedRoles: OrganizationMemberRole[] = [
        OrganizationMemberRole.ORGANIZATION_OWNER,
        OrganizationMemberRole.ORGANIZATION_ADMIN,
    ];

    if (!allowedRoles.includes(membership.organizationRole)) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "You do not have permission to perform this action"
        );
    }
};
