import { z } from "zod";
import { ProjectPriority, ProjectStatus } from "../../../generated/prisma/enums";

const createProjectValidationSchema = z.object({
    body: z.object({
        name: z.string().trim().min(2, "Project name is required").max(100),
        description: z.string().trim().optional(),
        priority: z.nativeEnum(ProjectPriority).optional(),
        startDate: z.string().datetime().optional(),
        dueDate: z.string().datetime().optional(),
    }),
});

const getAllProjectsValidationSchema = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid project ID"),
    }),
    query: z.object({
        page: z.coerce.number().int().min(1).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
        searchTerm: z.string().optional(),
        status: z.nativeEnum(ProjectStatus).optional(),
        priority: z.nativeEnum(ProjectPriority).optional(),
        sortOrder: z.enum(["asc", "desc"]).optional(),
    }),
});

const getSingleProjectValidationSchema = z.object({
    params: z.object({
        projectId: z.string().uuid("Invalid project ID"),
    }),
});

const updateProjectValidationSchema = z.object({
    params: z.object({
        projectId: z.string().uuid("Invalid project ID"),
    }),
    body: z.object({
        name: z.string().trim().min(2).max(100).optional(),
        description: z.string().trim().optional(),
        coverImage: z.string().url().optional(),
        priority: z.nativeEnum(ProjectPriority).optional(),
        status: z.nativeEnum(ProjectStatus).optional(),
        startDate: z.string().datetime().nullable().optional(),
        dueDate: z.string().datetime().nullable().optional(),
    })
});


const assignTeamValidationSchema = z.object({
    params: z.object({
        projectId: z.string().uuid("Invalid project ID"),
    }),

    body: z.object({
        teamId: z.string().uuid("Invalid team ID"),
    })
});

const getProjectTeamsValidationSchema = z.object({
    params: z.object({
        projectId: z.string().uuid("Invalid project ID"),
    }),
});

const getSingleProjectTeamValidationSchema = z.object({
    params: z.object({
        projectId: z.string().uuid("Invalid project ID"),
        teamId: z.string().uuid("Invalid team ID"),
    }),
});

const deleteProjectValidationSchema = z.object({
    params: z.object({
        projectId: z.string().uuid("Invalid project ID"),
    }),
})

const getProjectOverviewValidationSchema =  z.object({
    params: z.object({
        projectId: z.string().uuid("Invalid project ID"),
    }),
})

const getProjectStatisticsValidationSchema = z.object({
    params: z.object({
        projectId: z.string().uuid("Invalid project ID"),
    }),
}) 




export const ProjectValidation = {
    createProjectValidationSchema,
    getAllProjectsValidationSchema,
    getSingleProjectValidationSchema,
    updateProjectValidationSchema,
    assignTeamValidationSchema,
    getProjectTeamsValidationSchema,
    getSingleProjectTeamValidationSchema,
    deleteProjectValidationSchema,
    getProjectOverviewValidationSchema,
    getProjectStatisticsValidationSchema,
};