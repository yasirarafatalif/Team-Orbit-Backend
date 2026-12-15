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
    auth(),
    validateRequest(TaskManagementValidation.getAllTasks),
    TaskManagementController.getAllTasks
);

router.get(
    "/tasks/:taskId",
    auth(),
    validateRequest(TaskManagementValidation.getSingleTask),
    TaskManagementController.getSingleTask
);

router.patch(
    "/tasks/:taskId",
    auth(),
    validateRequest(TaskManagementValidation.updateTask),
    TaskManagementController.updateTask
);

export const TaskManagementRoute = router;