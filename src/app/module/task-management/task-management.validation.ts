import { z } from "zod";
import { TaskPriority, TaskStatus } from "../../../generated/prisma/enums";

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

const getAllTasks = z.object({
    params: z.object({
        projectId: z.string().uuid("Invalid project ID"),
    }),

    query: z.object({
        searchTerm: z.string().optional(),

        status: z.enum(TaskStatus).optional(),

        priority: z.enum(TaskPriority).optional(),

        page: z.coerce.number().int().min(1).default(1),

        limit: z.coerce.number().int().min(1).max(100).default(10),
    }),
});

const getSingleTask = z.object({
    params: z.object({
        taskId: z.string().uuid("Invalid task ID"),
    }),
});

const updateTask = z.object({
    params: z.object({
        taskId: z.string().uuid("Invalid task ID"),
    }),

    body: z.object({
        title: z.string().min(3).max(150).optional(),

        description: z.string().optional(),

        teamId: z.string().uuid("Invalid team ID").optional(),

        priority: z.enum(TaskPriority).optional(),

        status: z.enum(TaskStatus).optional(),

        startDate: z.string().datetime().nullable().optional(),

        dueDate: z.string().datetime().nullable().optional(),
    })
});

const deleteTaskValidationSchema = z.object({
    params: z.object({
        taskId: z.string().uuid("Invalid task ID"),
    }),
});

const getMyTasks = z.object({
    query: z.object({
        searchTerm: z.string().optional(),
        status: z.nativeEnum(TaskStatus).optional(),
        priority: z.nativeEnum(TaskPriority).optional(),
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(10),
    }),
})

const getTeamTasksZodSchema = z.object({
    params: z.object({
        teamId: z.string().uuid("Invalid team ID"),
    }),

    query: z.object({
        searchTerm: z.string().optional(),
        status: z.nativeEnum(TaskStatus).optional(),
        priority: z.nativeEnum(TaskPriority).optional(),
        page: z.coerce.number().int().min(1).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
    }),
})

export const TaskManagementValidation = {
    createTask,
    getAllTasks,
    getSingleTask,
    updateTask,
    deleteTaskValidationSchema,
    getMyTasks,
    getTeamTasksZodSchema,
};