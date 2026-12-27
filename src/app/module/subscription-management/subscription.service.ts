
import httpStatus from "http-status";
import {
    Role,
    OrganizationMemberStatus,
    OrganizationMemberRole,
    SubscriptionStatus,
    OrganizationStatus,
} from "../../../generated/prisma/enums";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import { RequestWithUser } from "../../middleware/checkAuth";
import { ICreateSubscription } from "./subscription.interface";
import { isAfter } from "date-fns";

const createSubscription = async (
    organizationId: string,
    payload: ICreateSubscription,
    user: RequestWithUser
) => {
    //  Check organization
    const organization = await prisma.organization.findUnique({
        where: {
            id: organizationId,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }
    if (organization.status !== OrganizationStatus.ACTIVE) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            `Organization is ${organization.status}`
        );
    }

    //  Check permission
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not an active member of this organization"
            );
        }

        const allowedRoles: OrganizationMemberRole[] = [
            OrganizationMemberRole.ORGANIZATION_OWNER,
            OrganizationMemberRole.ORGANIZATION_ADMIN,
        ];

        if (!allowedRoles.includes(membership.organizationRole)) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Only organization owner or admin can create a subscription"
            );
        }
    }

    //  Check plan
    const plan = await prisma.plan.findFirst({
        where: {
            id: payload.planId,
            isActive: true,
        },
    });

    if (!plan) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Active plan not found"
        );
    }

    //  Prevent duplicate pending subscription
    const pendingSubscription = await prisma.subscription.findFirst({
        where: {
            organizationId,
            status: SubscriptionStatus.PENDING,
        },
    });

    if (pendingSubscription) {
        throw new AppError(
            httpStatus.CONFLICT,
            "You already have a pending subscription"
        );
    }

    // Check current active subscription
    const activeSubscription = await prisma.subscription.findFirst({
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

    // Prevent purchasing the same active plan
    if (activeSubscription?.planId === payload.planId) {
        throw new AppError(
            httpStatus.CONFLICT,
            "Your organization is already subscribed to this plan"
        );
    }

    // Create pending subscription
    const result = await prisma.subscription.create({
        data: {
            organizationId,
            planId: payload.planId,
            createdById: user.userId,
            status: SubscriptionStatus.PENDING,
        },
        include: {
            plan: true,
        },
    });

    return result;
};

// get current subscription
const getCurrentSubscription = async (
    organizationId: string,
    user: RequestWithUser
) => {
    // Check organization
    const organization = await prisma.organization.findUnique({
        where: {
            id: organizationId,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }

    // Check organization membership
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not an active member of this organization"
            );
        }
    }

    // Find current active subscription
    const now = new Date();

    const subscription = await prisma.subscription.findFirst({
        where: {
            organizationId,
            status: SubscriptionStatus.ACTIVE,
            startDate: {
                lte: now,
            },
            OR: [
                {
                    endDate: null,
                },
                {
                    endDate: {
                        gt: now,
                    },
                },
            ],
        },
        include: {
            plan: true,
            createdBy: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    return subscription;

};

// get subscription history
const getSubscriptionHistory = async (
    organizationId: string,
    user: RequestWithUser
) => {
    // Check organization
    const organization = await prisma.organization.findUnique({
        where: {
            id: organizationId,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }

    // Check organization membership
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not an active member of this organization"
            );
        }
    }

    // Get subscription history
    const subscriptions = await prisma.subscription.findMany({
        where: {
            organizationId,
        },
        include: {
            plan: true,
            createdBy: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
            },
            payments: {
                select: {
                    id: true,
                    amount: true,
                    currency: true,
                    status: true,
                    gateway: true,
                    transactionId: true,
                    paidAt: true,
                    createdAt: true,
                },
                orderBy: {
                    createdAt: "desc",
                },
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    return subscriptions;
};

// cancel subscription
const cancelSubscription = async (
    subscriptionId: string,
    user: RequestWithUser
) => {
    // Find subscription
    const subscription = await prisma.subscription.findUnique({
        where: {
            id: subscriptionId,
        },
    });

    if (!subscription) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Subscription not found"
        );
    }

    // Check SUPER_ADMIN permission
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId: subscription.organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not an active member of this organization"
            );
        }

        // Only Owner and Admin can cancel
        if (
            membership.organizationRole !==
            OrganizationMemberRole.ORGANIZATION_OWNER &&
            membership.organizationRole !==
            OrganizationMemberRole.ORGANIZATION_ADMIN
        ) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Only organization owner or admin can cancel subscription"
            );
        }
    }

    // Check subscription status
    if (subscription.status !== SubscriptionStatus.ACTIVE) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Only active subscriptions can be cancelled"
        );
    };

    // Check expiry
    if (
        subscription.endDate &&
        !isAfter(subscription.endDate, new Date())
    ) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Subscription has already expired"
        );
    }

    // Check already cancelled
    if (subscription.cancelAtPeriodEnd) {
        throw new AppError(
            httpStatus.CONFLICT,
            "Subscription cancellation is already scheduled"
        );
    }

    // Schedule cancellation
    const updatedSubscription = await prisma.subscription.update({
        where: {
            id: subscriptionId,
        },
        data: {
            cancelAtPeriodEnd: true,
        },
        include: {
            plan: true,
        },
    });

    return updatedSubscription;
};

// resume subscription
const resumeSubscription = async (
    subscriptionId: string,
    user: RequestWithUser
) => {
    // Find subscription
    const subscription = await prisma.subscription.findUnique({
        where: {
            id: subscriptionId,
        },
    });

    if (!subscription) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Subscription not found"
        );
    }

    // Check organization membership
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId: subscription.organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not an active member of this organization"
            );
        }

        // Only Owner  can resume
        if (
            membership.organizationRole !==
            OrganizationMemberRole.ORGANIZATION_OWNER
        ) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Only organization owner or admin can resume subscription"
            );
        }
    }

    // Check subscription status
    if (subscription.status !== SubscriptionStatus.ACTIVE) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Only active subscriptions can be resumed"
        );
    }

    // Check cancellation status
    if (!subscription.cancelAtPeriodEnd) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "This subscription is not scheduled for cancellation"
        );
    }

    // Check expiry
    if (
        subscription.endDate &&
        !isAfter(subscription.endDate, new Date())
    ) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Subscription has already expired"
        );
    }

    // Resume subscription
    const updatedSubscription = await prisma.subscription.update({
        where: {
            id: subscriptionId,
        },
        data: {
            cancelAtPeriodEnd: false,
        },
        include: {
            plan: true,
        },
    });

    return updatedSubscription;
};

// manual renew subscription
const renewSubscription = async (
    organizationId: string,
    user: RequestWithUser
) => {
    // Check organization
    const organization = await prisma.organization.findUnique({
        where: {
            id: organizationId,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }

    if (organization.status !== OrganizationStatus.ACTIVE) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            `Organization is ${organization.status}`
        );
    }

    // Check permission
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not an active member of this organization"
            );
        }

        const allowedRoles: OrganizationMemberRole[] = [
            OrganizationMemberRole.ORGANIZATION_OWNER,
            OrganizationMemberRole.ORGANIZATION_ADMIN,
        ];

        if (!allowedRoles.includes(membership.organizationRole)) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Only organization owner or admin can renew subscription"
            );
        }
    }

    // Prevent duplicate pending subscription
    const pendingSubscription = await prisma.subscription.findFirst({
        where: {
            organizationId,
            status: SubscriptionStatus.PENDING,
        },
    });

    if (pendingSubscription) {
        throw new AppError(
            httpStatus.CONFLICT,
            "You already have a pending subscription"
        );
    }

    // Find latest previous subscription
    const previousSubscription = await prisma.subscription.findFirst({
        where: {
            organizationId,
            status: {
                not: SubscriptionStatus.PENDING,
            },
        },
        include: {
            plan: true,
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    if (!previousSubscription) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "No previous subscription found. Please create a subscription first"
        );
    }

    // Check previous plan
    if (!previousSubscription.plan.isActive) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Your previous plan is no longer available"
        );
    }

    // Create new pending subscription
    const result = await prisma.subscription.create({
        data: {
            organizationId,
            planId: previousSubscription.planId,
            createdById: user.userId,
            status: SubscriptionStatus.PENDING,
        },
        include: {
            plan: true,
        },
    });
    return result;
};
// Expire subscriptions
const expireSubscriptions = async () => {
    const now = new Date();

    const result = await prisma.subscription.updateMany({
        where: {
            status: SubscriptionStatus.ACTIVE,
            endDate: {
                lte: now,
            },
        },
        data: {
            status: SubscriptionStatus.EXPIRED,
        },
    });

    return {
        expiredCount: result.count,
        message: `${result.count} subscription(s) expired successfully`,
    };
};

export const SubscriptionService = {
    createSubscription,
    getCurrentSubscription,
    getSubscriptionHistory,
    cancelSubscription,
    resumeSubscription,
    renewSubscription,
    expireSubscriptions,
};
