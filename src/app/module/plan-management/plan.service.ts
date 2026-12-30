import httpStatus from 'http-status';
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import { ICreatePlan, IUpdatePlan } from "./plan.interface";
import { Prisma } from '../../../generated/prisma/client';
import { RequestWithUser } from '../../middleware/checkAuth';
import { AuditLogService } from '../audit-log/audit-log.service';


const createPlan = async (payload: ICreatePlan, user: RequestWithUser) => {
    const existingPlan = await prisma.plan.findFirst({
        where: {
            OR: [
                { name: { equals: payload.name, mode: "insensitive" } },
                { slug: payload.slug },
            ],
        },
    });

    if (existingPlan) {
        throw new AppError(
            httpStatus.CONFLICT,
            "A plan with this name or slug already exists"
        );
    }

    return prisma.$transaction(async (tx) => {
        const plan = await tx.plan.create({
            data: {
                ...payload,
                features: payload.features as Prisma.InputJsonValue | undefined,
            },
        });

        await AuditLogService.createAuditLog({
            actorId: user.userId,
            action: "PLAN_CREATED",
            entity: "PLAN",
            entityId: plan.id,
            description: `Plan "${plan.name}" was created.`,
            metadata: {
                planName: plan.name,
                slug: plan.slug,
                price: plan.price,
                billingCycle: plan.billingCycle,
            },
        }, tx);

        return plan;
    });
};


const getAllPlans = async () => {
    return prisma.plan.findMany({
        where: {
            isActive: true,
        },
        orderBy: {
            sortOrder: "asc",
        },
    });
};

const getSinglePlan = async (planId: string) => {
    const plan = await prisma.plan.findFirst({
        where: {
            id: planId,
            isActive: true,
        },
    });

    if (!plan) {
        throw new AppError(httpStatus.NOT_FOUND, "Plan not found");
    }

    return plan;
};

const deletePlan = async (planId: string, user: RequestWithUser) => {
    const plan = await prisma.plan.findUnique({
        where: { id: planId },
        include: {
            subscriptions: {
                where: {
                    status: "ACTIVE",
                },
                select: { id: true },
            },
        },
    });

    if (!plan) {
        throw new AppError(httpStatus.NOT_FOUND, "Plan not found");
    }

    if (plan.subscriptions.length > 0) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "This plan has active subscriptions. Deactivate it instead."
        );
    }

    return prisma.$transaction(async (tx) => {
        const deactivatedPlan = await tx.plan.update({
            where: { id: planId },
            data: { isActive: false },
        });

        await AuditLogService.createAuditLog({
            actorId: user.userId,
            action: "PLAN_DEACTIVATED",
            entity: "PLAN",
            entityId: deactivatedPlan.id,
            description: `Plan "${deactivatedPlan.name}" was deactivated.`,
            metadata: {
                planName: deactivatedPlan.name,
                previousStatus: true,
                newStatus: false,
            },
        }, tx);

        return deactivatedPlan;
    });
};

const updatePlan = async (
    planId: string,
    payload: IUpdatePlan,
    user: RequestWithUser
) => {
    const existingPlan = await prisma.plan.findUnique({
        where: { id: planId },
    });

    if (!existingPlan) {
        throw new AppError(httpStatus.NOT_FOUND, "Plan not found");
    }

    if (payload.slug || payload.name) {
        const duplicatePlan = await prisma.plan.findFirst({
            where: {
                id: { not: planId },
                OR: [
                    ...(payload.slug ? [{ slug: payload.slug }] : []),
                    ...(payload.name
                        ? [{
                            name: {
                                equals: payload.name,
                                mode: "insensitive" as const,
                            },
                        }]
                        : []),
                ],
            },
        });

        if (duplicatePlan) {
            throw new AppError(
                httpStatus.CONFLICT,
                "Another plan already uses this name or slug"
            );
        }
    }

    return prisma.$transaction(async (tx) => {
        const updatedPlan = await tx.plan.update({
            where: { id: planId },
            data: {
                ...payload,
                features: payload.features === undefined
                    ? undefined
                    : payload.features === null
                        ? Prisma.JsonNull
                        : payload.features as Prisma.InputJsonValue,
            },
        });

        await AuditLogService.createAuditLog({
            actorId: user.userId,
            action: "PLAN_UPDATED",
            entity: "PLAN",
            entityId: updatedPlan.id,
            description: `Plan "${updatedPlan.name}" was updated.`,
            metadata: {
                changes: {
                    name: {
                        previous: existingPlan.name,
                        new: updatedPlan.name,
                    },
                    price: {
                        previous: existingPlan.price,
                        new: updatedPlan.price,
                    },
                    billingCycle: {
                        previous: existingPlan.billingCycle,
                        new: updatedPlan.billingCycle,
                    },
                    isActive: {
                        previous: existingPlan.isActive,
                        new: updatedPlan.isActive,
                    },
                },
            },
        }, tx);

        return updatedPlan;
    });
};

export const PlanService = {
    createPlan,
    getSinglePlan,
    deletePlan,
    getAllPlans,
    updatePlan,

}