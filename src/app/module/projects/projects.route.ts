import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";
import { ProjectValidation } from "./projects.validations";
import { ProjectController } from "./projects.controller";
import { Role } from "../../../generated/prisma/enums";



const router = Router();



// get single projects

router.get(
    "/:projectId",
    auth(
        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN,
        Role.MEMBER
    ),
    validateRequest(ProjectValidation.getSingleProjectValidationSchema),
    ProjectController.getSingleProject
);

//update projects api
router.patch(
    "/:projectId",
    auth(
         Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN,
    ),
    validateRequest(ProjectValidation.updateProjectValidationSchema),
    ProjectController.updateProject
);

// create projects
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


// 
router.get(
    "/:organizationId/projects",
    auth(
        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN,
        Role.MEMBER
    ),
    validateRequest(ProjectValidation.getAllProjectsValidationSchema),
    ProjectController.getAllProjects
);

export const ProjectRoutes = router;