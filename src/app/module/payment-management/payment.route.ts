import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";
import { PaymentValidation } from "./payment.validation";
import { PaymentController } from "./payment.controller";

const router = Router();

router.post(
    "/subscriptions/:subscriptionId/init",
    auth(),
    validateRequest(PaymentValidation.createPayment),
    PaymentController.initPayment
);
// Payment Details
router.get(
    "/:paymentId",
    auth(),
    validateRequest(PaymentValidation.getPaymentDetails),
    PaymentController.getPaymentDetails
);

//payments history
router.get(
    "/organizations/:organizationId/history",
    auth(),
    validateRequest(PaymentValidation.getPaymentHistory),
    PaymentController.getPaymentHistory
);

router.post(
    "/sslcommerz/success",
    // auth(),
    PaymentController.successPayment
);
router.post(
    "/sslcommerz/fail",
    // auth(),
    PaymentController.failPayment
);

router.post(
    "/sslcommerz/cancel",
    // auth(),
    PaymentController.cancelPayment
);

// router.post(
//     "/sslcommerz/ipn",
//     PaymentController.ipnPayment
// );
export const PaymentRoute = router;