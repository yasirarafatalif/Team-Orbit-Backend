
import { Router } from "express";

import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";

import { SubscriptionValidation } from "./subscription.validation";
import { SubscriptionController } from "./subscription.controller";

const router = Router();


router.post(
    "/organizations/:organizationId",
    auth(),
    validateRequest(SubscriptionValidation.createSubscription),
    SubscriptionController.createSubscription
);

router.patch(
    "/:subscriptionId/cancel",
    auth(),
    validateRequest(SubscriptionValidation.cancelSubscription),
    SubscriptionController.cancelSubscription
);

router.patch(
    "/:subscriptionId/resume",
    auth(),
    validateRequest(SubscriptionValidation.resumeSubscription),
    SubscriptionController.resumeSubscription
);

router.post(
    "/organizations/:organizationId/renew",
    auth(),
    validateRequest(SubscriptionValidation.renewSubscription),
    SubscriptionController.renewSubscription
);

router.get(
    "/organizations/:organizationId",
    auth(),
    validateRequest(SubscriptionValidation.getCurrentSubscription),
    SubscriptionController.getCurrentSubscription
);

router.get(
    "/organizations/:organizationId/history",
    auth(),
    validateRequest(SubscriptionValidation.getSubscriptionHistory),
    SubscriptionController.getSubscriptionHistory
);

export const SubscriptionRoute = router;
