
import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";
import { RefundValidation } from "./refund.validation";
import { RefundController } from "./refund.controller";
import { Role } from "../../../generated/prisma/enums";




const router = Router();

// Create Refund
router.post(
    "/payments/:paymentId",
    auth(
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.ORGANIZATION_ADMIN
    ),
    validateRequest(RefundValidation.createRefund),
    RefundController.createRefund,
);

// Get Payment Refund History
router.get(
    "/payments/:paymentId",
    auth(
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.ORGANIZATION_ADMIN
    ),
    validateRequest(RefundValidation.getPaymentRefunds),
    RefundController.getPaymentRefunds,
);

// Get Refund Details
router.get(
    "/:refundId",
    auth(
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.ORGANIZATION_ADMIN
    ),
    validateRequest(RefundValidation.getRefundDetails),
    RefundController.getRefundDetails,
);

// Check Refund Status
router.get(
    "/:refundId/status",
    auth(
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.ORGANIZATION_ADMIN
    ),
    validateRequest(RefundValidation.getRefundDetails),
    RefundController.checkRefundStatus,
);

export const RefundRoute = router;
