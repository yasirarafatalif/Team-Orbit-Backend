
import { z } from "zod";

const createSubscription = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),
    body: z.object({
        planId: z.string().uuid("Invalid plan ID"),
    }),
});

const getCurrentSubscription = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),
});

const getSubscriptionHistory = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),
});

const cancelSubscription = z.object({
    params: z.object({
        subscriptionId: z.string().uuid("Invalid subscription ID"),
    }),
});

const resumeSubscription = z.object({
    params: z.object({
        subscriptionId: z.string().uuid("Invalid subscription ID"),
    }),
});

const renewSubscription = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),
});

export const SubscriptionValidation = {
    createSubscription,
    getCurrentSubscription,
    getSubscriptionHistory,
    cancelSubscription,
    resumeSubscription,
    renewSubscription,
};
