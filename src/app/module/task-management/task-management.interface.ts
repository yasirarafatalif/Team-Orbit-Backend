import { TaskPriority, TaskStatus } from "../../../generated/prisma/enums";

export interface ICreateTask {
    title: string;
    description?: string;
    teamId: string;
    priority?: TaskPriority;
    startDate?: string;
    dueDate?: string;
}

export interface IGetAllTasks {
    searchTerm?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    page?: number;
    limit?: number;
}

export interface IUpdateTask {
    title?: string;
    description?: string;
    teamId?: string;
    priority?: TaskPriority;
    status?: TaskStatus;
    startDate?: string | null;
    dueDate?: string | null;
}

export interface IGetMyTasks {
    searchTerm?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    page?: number;
    limit?: number;
}

export interface IGetTeamTasks {
    searchTerm?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    page?: number;
    limit?: number;
}