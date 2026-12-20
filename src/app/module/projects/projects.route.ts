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


// assign team 
router.post(
    "/:projectId/teams",
    auth(
        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN,
    ),
    validateRequest(ProjectValidation.assignTeamValidationSchema),
    ProjectController.assignTeamToProject
);

// get assign teams to projects
router.get(
    "/:projectId/teams",
    auth(

    ),
    validateRequest(ProjectValidation.getProjectTeamsValidationSchema),
    ProjectController.getProjectTeams
);

// get single teams to projects

router.get(
    "/:projectId/teams/:teamId",
    auth(
        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN
    ),
    validateRequest(ProjectValidation.getSingleProjectTeamValidationSchema),
    ProjectController.getSingleProjectTeam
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

router.delete(
    "/:projectId",
    auth(
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN
    ),
    validateRequest(ProjectValidation.deleteProjectValidationSchema),
    ProjectController.deleteProject
);

router.get(
    "/:projectId/overview",
    auth(
        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN,
        Role.MEMBER
    ),
    validateRequest(
        ProjectValidation.getProjectOverviewValidationSchema
    ),
    ProjectController.getProjectOverview
);


router.get(
    "/:projectId/statistics",
    auth(
        // Role.MANAGER,
        // Role.ORGANIZATION_ADMIN,
        // Role.ORGANIZATION_OWNER,
        // Role.SUPER_ADMIN,
        // Role.MEMBER
    ),
    validateRequest(
        ProjectValidation.getProjectStatisticsValidationSchema
    ),
    ProjectController.getProjectStatistics
);

export const ProjectRoutes = router;