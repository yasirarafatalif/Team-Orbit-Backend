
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

export const SubscriptionService = {
    createSubscription,
};
