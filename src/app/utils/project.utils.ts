
import httpStatus from "http-status";
import { isAfter } from "date-fns";

import {
    Prisma,
    SubscriptionStatus,
} from "../../generated/prisma/client";

import { AppError } from "./AppError";

type DatabaseClient = Prisma.TransactionClient;

export const checkOrganizationProjectLimit = async (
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
            "Your subscription has expired. Please renew your subscription to create new projects."
        );
    }

    // Determine project limit
    const activeSubscription =
        latestSubscription?.status === SubscriptionStatus.ACTIVE
            ? latestSubscription
            : null;

    // Default limit without subscription = 1 project
    const projectLimit = activeSubscription
        ? activeSubscription.plan.maxProjects
        : 1;

    // Unlimited projects
    if (projectLimit === null) return;

    // Count existing projects
    const existingProjects = await db.project.count({
        where: {
            organizationId,
            deletedAt: null,
        },
    });

    // Validate project limit
    if (existingProjects >= projectLimit) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            activeSubscription
                ? `Your ${activeSubscription.plan.name} allows only ${projectLimit} projects. Please upgrade your plan.`
                : "Without an active subscription, you can create only 1 project. Please subscribe to create more projects."
        );
    }
};
