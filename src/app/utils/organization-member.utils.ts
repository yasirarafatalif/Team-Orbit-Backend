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

    // Find latest subscription
    const latestSubscription = await db.subscription.findFirst({
        where: {
            organizationId,
        },
        include: {
            plan: true,
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    // Check subscription expiry
    if (
        latestSubscription &&
        (
            latestSubscription.status === SubscriptionStatus.EXPIRED ||
            (
                latestSubscription.status === SubscriptionStatus.ACTIVE &&
                latestSubscription.endDate !== null &&
                !isAfter(latestSubscription.endDate, now)
            )
        )
    ) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your subscription has expired. Please renew your subscription to add new members."
        );
    }

    // Determine member limit
    const activeSubscription =
        latestSubscription?.status === SubscriptionStatus.ACTIVE
            ? latestSubscription
            : null;

    const memberLimit = activeSubscription
        ? activeSubscription.plan.maxMembers
        : 3;

    // Unlimited members
    if (memberLimit === null) return;

    // Count active members
    const existingMembers = await db.organizationMember.count({
        where: {
            organizationId,
            status: OrganizationMemberStatus.ACTIVE,
        },
    });

    // Count pending invitations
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

    // Validate member limit
    const totalMembers = existingMembers + pendingInvitations;

    if (totalMembers >= memberLimit) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            `Your organization has reached its member limit (${memberLimit}). Please upgrade your plan.`
        );
    }
};