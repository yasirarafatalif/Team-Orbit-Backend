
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

export const SubscriptionRoute = router;
