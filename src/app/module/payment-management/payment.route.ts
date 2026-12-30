import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";
import { PaymentValidation } from "./payment.validation";
import { PaymentController } from "./payment.controller";
import { Role } from "../../../generated/prisma/enums";

const router = Router();


// payment init
router.post(
    "/:subscriptionId",
    auth(
        Role.ORGANIZATION_OWNER
    ),
    validateRequest(PaymentValidation.createPayment),
    PaymentController.initPayment
);
// Payment Details
router.get(
    "/:paymentId",
    auth(
        Role.ORGANIZATION_ADMIN,
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER
    ),
    validateRequest(PaymentValidation.getPaymentDetails),
    PaymentController.getPaymentDetails
);

// Get Organization Payment History
router.get(
    "/organizations/:organizationId",
    auth(
        Role.ORGANIZATION_ADMIN,
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER
    ),
    validateRequest(PaymentValidation.getPaymentHistory),
    PaymentController.getPaymentHistory
);

router.post(
    "/sslcommerz/success",
    auth(
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER
    ),
    PaymentController.successPayment
);
router.post(
    "/sslcommerz/fail",
    auth(
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER
    ),
    PaymentController.failPayment
);

router.post(
    "/sslcommerz/cancel",
    auth(
        
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER
    ),
    PaymentController.cancelPayment
);

// router.post(
//     "/sslcommerz/ipn",
//     PaymentController.ipnPayment
// );


export const PaymentRoute = router;