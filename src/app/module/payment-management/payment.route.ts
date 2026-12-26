import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";
import { PaymentValidation } from "./payment.validation";
import { PaymentController } from "./payment.controller";

const router = Router();

router.post(
    "/subscriptions/:subscriptionId",
    auth(),
    validateRequest(PaymentValidation.createPayment),
    PaymentController.createPayment
);

export const PaymentRoute = router;