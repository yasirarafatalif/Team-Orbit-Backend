import z from "zod";


const getPaymentRefunds = z.object({
    params: z.object({
        paymentId: z.string().uuid("Invalid Payment ID."),
    }),
});

const createRefund = z.object({
    params: z.object({
        paymentId: z.string().uuid("Invalid Payment ID."),
    }),
    body: z.object({
        amount: z.number().positive(),
        reason: z.string().trim().min(3).max(255),
    }),
});

const getRefundDetails = z.object({
    params: z.object({
        refundId: z.string().uuid("Invalid Payment ID."),
    }),
});




export const RefundValidation = {
    createRefund,
    getPaymentRefunds,
    getRefundDetails,
};