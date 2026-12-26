
import { z } from "zod";

const createSubscription = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),
    body: z.object({
        planId: z.string().uuid("Invalid plan ID"),
    }),
});

export const SubscriptionValidation = {
    createSubscription,
};
