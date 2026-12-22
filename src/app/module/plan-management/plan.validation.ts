
import { z } from "zod";
import { BillingCycle } from "../../../generated/prisma/enums";

const createPlan = z.object({
    body: z.object({
        name: z.string().min(2).max(100),
        slug: z.string().min(2).max(100)
            .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers and hyphens"),
        description: z.string().optional(),
        price: z.coerce.number().min(0),
        currency: z.string().default("BDT"),
        billingCycle: z.nativeEnum(BillingCycle),
        maxMembers: z.number().int().positive().nullable().optional(),
        maxTeams: z.number().int().positive().nullable().optional(),
        maxProjects: z.number().int().positive().nullable().optional(),
        features: z.record(z.string(), z.unknown()).optional(),
        sortOrder: z.number().int().min(0).optional(),
    }),
});

const updatePlan = z.object({
    params: z.object({
        planId: z.string().uuid("Invalid Plan ID."),
    }),
    body: z.object({
        name: z.string().min(2).max(100).optional(),
        slug: z.string().min(2).max(100)
            .regex(/^[a-z0-9-]+$/).optional(),
        description: z.string().nullable().optional(),
        price: z.coerce.number().min(0).optional(),
        currency: z.string().optional(),
        billingCycle: z.nativeEnum(BillingCycle).optional(),
        maxMembers: z.number().int().positive().nullable().optional(),
        maxTeams: z.number().int().positive().nullable().optional(),
        maxProjects: z.number().int().positive().nullable().optional(),
        features: z.record(z.string(), z.unknown()).nullable().optional(),
        isActive: z.boolean().optional(),
        sortOrder: z.number().int().min(0).optional(),
    })
});

const getSinglePlan = z.object({
    params: z.object({
        planId: z.string().uuid(),
    }),
});

const deletePlan = z.object({
    params: z.object({
        planId: z.string().uuid(),
    }),
});

export const PlanValidation = {
    createPlan,
    updatePlan,
    getSinglePlan,
    deletePlan,
};
