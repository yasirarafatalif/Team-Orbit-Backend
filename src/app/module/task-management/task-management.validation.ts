import { z } from "zod";
import { TaskPriority } from "../../../generated/prisma/enums";

const createTask = z.object({
    body: z.object({
        title: z
            .string()
            .min(3, "Task title must be at least 3 characters")
            .max(150, "Task title cannot exceed 150 characters"),

        description: z.string().optional(),

        teamId: z
            .string()
            .uuid("Invalid team ID"),

        priority: z
            .nativeEnum(TaskPriority)
            .optional(),

        startDate: z
            .string()
            .datetime("Invalid start date")
            .optional(),

        dueDate: z
            .string()
            .datetime("Invalid due date")
            .optional(),
    }),

    params: z.object({
        projectId: z
            .string()
            .uuid("Invalid project ID"),
    }),
});

export const TaskManagementValidation = {
    createTask,
};