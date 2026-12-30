import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";
import { TaskManagementValidation } from "./task-management.validation";
import { TaskManagementController } from "./task-management.controller";
import { Role } from "../../../generated/prisma/enums";


const router = Router();

router.post(
    "/projects/:projectId/tasks",
    auth(

        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN
    ),
    validateRequest(TaskManagementValidation.createTask),
    TaskManagementController.createTask
);

router.get(
    "/projects/:projectId/tasks",
    auth(
        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN,
        Role.MEMBER
    ),
    validateRequest(TaskManagementValidation.getAllTasks),
    TaskManagementController.getAllTasks
);

router.get(
    "/tasks/:taskId",
    auth(
        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN,
        Role.MEMBER
    ),
    validateRequest(TaskManagementValidation.getSingleTask),
    TaskManagementController.getSingleTask
);

router.patch(
    "/tasks/:taskId",
    auth(
        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN
    ),
    validateRequest(TaskManagementValidation.updateTask),
    TaskManagementController.updateTask
);


router.delete(
    "/tasks/:taskId",
    auth(
        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN
    ),
    validateRequest(
        TaskManagementValidation.deleteTaskValidationSchema
    ),
    TaskManagementController.deleteTask
);

router.get(
    "/my-tasks",
    auth(
        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN,
        Role.MEMBER
    ),
    validateRequest(TaskManagementValidation.getMyTasks),
    TaskManagementController.getMyTasks
);

router.get(
    "/teams/:teamId/tasks",
    auth(
        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN,
        Role.MEMBER
    ),
    validateRequest(TaskManagementValidation.getTeamTasksZodSchema),
    TaskManagementController.getTeamTasks
);

export const TaskManagementRoute = router;