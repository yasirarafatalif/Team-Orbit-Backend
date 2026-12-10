import { ProjectPriority, ProjectStatus } from "../../../generated/prisma/enums";

export interface ICreateProject {
    name: string;
    description?: string;
    priority?: ProjectPriority;
    status?: ProjectStatus;
    startDate?: string;
    dueDate?: string;
}