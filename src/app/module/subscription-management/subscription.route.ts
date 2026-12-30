
import { Router } from "express";

import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";

import { SubscriptionValidation } from "./subscription.validation";
import { SubscriptionController } from "./subscription.controller";
import { Role } from "../../../generated/prisma/enums";

const router = Router();


router.post(
    "/organizations/:organizationId",
    auth(
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER,
    ),
    validateRequest(SubscriptionValidation.createSubscription),
    SubscriptionController.createSubscription
);

router.patch(
    "/:subscriptionId/cancel",
    auth(
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.ORGANIZATION_ADMIN
    ),
    validateRequest(SubscriptionValidation.cancelSubscription),
    SubscriptionController.cancelSubscription
);

router.patch(
    "/:subscriptionId/resume",
    auth(
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.ORGANIZATION_ADMIN
    ),
    validateRequest(SubscriptionValidation.resumeSubscription),
    SubscriptionController.resumeSubscription
);

router.post(
    "/organizations/:organizationId/renew",
    auth(
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.ORGANIZATION_ADMIN
    ),
    validateRequest(SubscriptionValidation.renewSubscription),
    SubscriptionController.renewSubscription
);

router.get(
    "/organizations/:organizationId",
    auth(
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.ORGANIZATION_ADMIN,
    ),
    validateRequest(SubscriptionValidation.getCurrentSubscription),
    SubscriptionController.getCurrentSubscription
);

router.get(
    "/organizations/:organizationId/history",
    auth(
        Role.SUPER_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.ORGANIZATION_ADMIN
    ),
    validateRequest(SubscriptionValidation.getSubscriptionHistory),
    SubscriptionController.getSubscriptionHistory
);

export const SubscriptionRoute = router;
