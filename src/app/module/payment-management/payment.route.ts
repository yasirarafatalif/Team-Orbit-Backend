import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";
import { PaymentValidation } from "./payment.validation";
import { PaymentController } from "./payment.controller";

const router = Router();


// payment init
router.post(
    "/:subscriptionId",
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

// Get Organization Payment History
router.get(
    "/organizations/:organizationId",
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


// Request a Refund
router.post(
    "/:paymentId/refunds",
    auth(),
    // validateRequest(PaymentValidation.createRefund),
    // PaymentController.createRefund
);

// Get Payment Refund Details
router.get(
    "/:paymentId/refunds",
    auth(),
    // validateRequest(PaymentValidation.getRefundDetails),
    // PaymentController.getRefundDetails
);

export const PaymentRoute = router;