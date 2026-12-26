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

export const PaymentValidation = {
    createPayment,
};