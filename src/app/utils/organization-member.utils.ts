import httpStatus from "http-status";
import { isAfter } from "date-fns";
import { OrganizationInvitationStatus, OrganizationMemberStatus, Prisma, SubscriptionStatus } from "../../generated/prisma/client";
import { AppError } from "./AppError";


type DatabaseClient = Prisma.TransactionClient;

export const checkOrganizationMemberLimit = async (
    db: DatabaseClient,
    organizationId: string,
    excludeInvitationId?: string
) => {
    const now = new Date();

    const activeSubscription = await db.subscription.findFirst({
        where: {
            organizationId,
            status: SubscriptionStatus.ACTIVE,
        },
        include: {
            plan: true,
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    const subscription =
        activeSubscription &&
        (!activeSubscription.endDate ||
            isAfter(activeSubscription.endDate, now))
            ? activeSubscription
            : null;

    const memberLimit = subscription
        ? subscription.plan.maxMembers
        : 3;

    if (memberLimit === null) return;

    const existingMembers = await db.organizationMember.count({
        where: {
            organizationId,
            status: OrganizationMemberStatus.ACTIVE,
        },
    });

    const pendingInvitations = await db.organizationInvitation.count({
        where: {
            organizationId,
            status: OrganizationInvitationStatus.PENDING,
            expiresAt: {
                gt: now,
            },
            ...(excludeInvitationId && {
                id: {
                    not: excludeInvitationId,
                },
            }),
        },
    });

    if (existingMembers + pendingInvitations >= memberLimit) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            `Your organization has reached its member limit (${memberLimit}). Please upgrade your plan.`
        );
    }
};