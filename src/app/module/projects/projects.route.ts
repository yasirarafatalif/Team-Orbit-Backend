import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";
import { ProjectValidation } from "./projects.validations";
import { ProjectController } from "./projects.controller";
import { Role } from "../../../generated/prisma/enums";



const router = Router();

router.post(
    "/:organizationId/projects",
    auth(
        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN
    ),
    validateRequest(ProjectValidation.createProjectValidationSchema),
    ProjectController.createProject
);

export const ProjectRoutes = router;