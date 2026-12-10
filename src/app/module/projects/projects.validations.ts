import { z } from "zod";
import { ProjectPriority, ProjectStatus } from "../../../generated/prisma/enums";

const createProjectValidationSchema = z.object({
    name: z.string().trim().min(2, "Project name is required").max(100),
    description: z.string().trim().optional(),
    priority: z.nativeEnum(ProjectPriority).optional(),
    status: z.nativeEnum(ProjectStatus).optional(),
    startDate: z.string().datetime().optional(),
    dueDate: z.string().datetime().optional(),
}
);

export const ProjectValidation = {
    createProjectValidationSchema,
};