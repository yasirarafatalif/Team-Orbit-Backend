
import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";
import { RefundValidation } from "./refund.validation";
import { RefundController } from "./refund.controller";




const router = Router();

// Create Refund
router.post(
    "/payments/:paymentId",
    auth(),
    validateRequest(RefundValidation.createRefund),
    RefundController.createRefund,
);

// Get Payment Refund History
router.get(
    "/payments/:paymentId",
    auth(),
    validateRequest(RefundValidation.getPaymentRefunds),
    RefundController.getPaymentRefunds,
);

// Get Refund Details
router.get(
    "/:refundId",
    auth(),
    validateRequest(RefundValidation.getRefundDetails),
    RefundController.getRefundDetails,
);

// Check Refund Status
router.get(
    "/:refundId/status",
    auth(),
    validateRequest(RefundValidation.getRefundDetails),
    RefundController.checkRefundStatus,
);

export const RefundRoute = router;
