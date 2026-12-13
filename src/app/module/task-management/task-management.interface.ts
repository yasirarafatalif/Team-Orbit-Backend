import { TaskPriority } from "../../../generated/prisma/enums";

export interface ICreateTask {
    title: string;
    description?: string;
    teamId: string;
    priority?: TaskPriority;
    startDate?: string;
    dueDate?: string;
}