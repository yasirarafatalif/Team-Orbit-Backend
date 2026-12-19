import { ProjectPriority, ProjectStatus } from "../../../generated/prisma/enums";

export interface ICreateProject {
    name: string;
    description?: string;
    priority?: ProjectPriority;
    // status?: ProjectStatus;
    startDate?: string;
    dueDate?: string;
}

export interface IProjectQuery {
    page?: number;
    limit?: number;
    searchTerm?: string;
    status?: ProjectStatus;
    priority?: ProjectPriority;
    sortOrder?: "asc" | "desc";
}


export interface IUpdateProject {
    name?: string;
    description?: string;
    coverImage?: string;
    priority?: ProjectPriority;
    status?: ProjectStatus;
    startDate?: string | null;
    dueDate?: string | null;
}

export interface IAssignTeam {
    teamId: string;
}

export interface IDeleteProject {
    projectId: string;
}

