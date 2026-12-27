import { z } from "zod";
import { PaymentGateway } from "../../../generated/prisma/enums";

const createPayment = z.object({
    params: z.object({
        subscriptionId: z.string().uuid("Invalid subscription ID"),
    }),
    // body: z.object({
    //     gateway: z.nativeEnum(PaymentGateway),
    // }),
});

const getPaymentHistory = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),
    query: z.object({
        page: z.coerce.number().int().min(1).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
    }),
});
const getPaymentDetails = z.object({
    params: z.object({
        paymentId: z.string().uuid("Invalid Payment ID"),
    }),

});


export const PaymentValidation = {
    createPayment,
    getPaymentHistory,
    getPaymentDetails,
};