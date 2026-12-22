import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { Role } from "../../../generated/prisma/enums";
import { validateRequest } from "../../middleware/validation";
import { PlanValidation } from "./plan.validation";
import { PlanController } from "./plan.controller";

const router = Router();

router.post(
    "/",
    auth(Role.SUPER_ADMIN),
    validateRequest(PlanValidation.createPlan),
    PlanController.createPlan
);

router.get(
    "/plans",
    PlanController.getAllPlans
);

router.get(
    "/:planId",
    validateRequest(PlanValidation.getSinglePlan),
    PlanController.getSinglePlan
);

router.patch(
    "/:planId",
    auth(Role.SUPER_ADMIN),
    validateRequest(PlanValidation.updatePlan),
    PlanController.updatePlan
);

router.delete(
    "/:planId",
    auth(Role.SUPER_ADMIN),
    validateRequest(PlanValidation.deletePlan),
    PlanController.deletePlan
);



export const PlanManagementRoute = router;