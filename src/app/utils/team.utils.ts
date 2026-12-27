
import httpStatus from "http-status";
import { isAfter } from "date-fns";

import {
    Prisma,
    SubscriptionStatus,
} from "../../generated/prisma/client";

import { AppError } from "./AppError";

type DatabaseClient = Prisma.TransactionClient;

export const checkOrganizationTeamLimit = async (
    db: DatabaseClient,
    organizationId: string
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
            "Your subscription has expired. Please renew your subscription to create new teams."
        );
    }

    // Determine team limit
    const activeSubscription =
        latestSubscription?.status === SubscriptionStatus.ACTIVE
            ? latestSubscription
            : null;

    // Default limit without subscription = 1 team
    const teamLimit = activeSubscription
        ? activeSubscription.plan.maxTeams
        : 1;

    // Unlimited teams
    if (teamLimit === null) return;

    // Count existing teams
    const existingTeams = await db.team.count({
        where: {
            organizationId,
            deletedAt: null,
        },
    });

    // Validate team limit
    if (existingTeams >= teamLimit) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            activeSubscription
                ? `Your ${activeSubscription.plan.name} allows only ${teamLimit} teams. Please upgrade your plan.`
                : "Without an active subscription, you can create only 1 team. Please subscribe to create more teams."
        );
    }
};
