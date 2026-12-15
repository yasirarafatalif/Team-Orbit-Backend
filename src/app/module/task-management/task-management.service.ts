
import httpStatus from "http-status";
import { Role, OrganizationMemberStatus, OrganizationMemberRole, ProjectStatus } from "../../../generated/prisma/enums";
import { ICreateTask, IGetAllTasks } from "./task-management.interface";
import { AppError } from "../../utils/AppError";
import { RequestWithUser } from "../../middleware/checkAuth";
import { prisma } from "../../lib/prisma";
import { Prisma } from "../../../generated/prisma/client";


const createTask = async (
    projectId: string,
    payload: ICreateTask,
    user: RequestWithUser
) => {

    //  Check Project
    const project = await prisma.project.findFirst({
        where: {
            id: projectId,
            deletedAt: null,
        },
    });

    if (!project) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Project not found"
        );
    }
    if (
        project.status === ProjectStatus.ON_HOLD ||
        project.status === ProjectStatus.COMPLETED ||
        project.status === ProjectStatus.ARCHIVED
    ) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            `Cannot create task because project is ${project.status.toLowerCase()}`
        );
    }

    // Check Organization Membership
    let membership = null;

    if (user.role !== Role.SUPER_ADMIN) {
        membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId: project.organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not an active member of this organization"
            );
        }

        // Check Permission
        if (
            membership.organizationRole !== OrganizationMemberRole.MANAGER &&
            membership.organizationRole !== OrganizationMemberRole.ORGANIZATION_ADMIN &&
            membership.organizationRole !== OrganizationMemberRole.ORGANIZATION_OWNER
        ) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You do not have permission to create tasks"
            );
        }
    }

    //  Check Team
    const team = await prisma.team.findFirst({
        where: {
            id: payload.teamId,
            organizationId: project.organizationId,
            deletedAt: null,
        },
    });

    if (!team) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Team not found"
        );
    }

    //  Check Team Assignment with Project
    const assignedTeam = await prisma.projectTeam.findFirst({
        where: {
            projectId,
            teamId: payload.teamId,
        },
    });

    if (!assignedTeam) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "This team is not assigned to the project"
        );
    }

    //  Check Dates
    if (
        payload.startDate &&
        payload.dueDate &&
        new Date(payload.dueDate) < new Date(payload.startDate)
    ) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Due date cannot be earlier than start date"
        );
    }

    //  Create Task
    const result = await prisma.task.create({
        data: {
            title: payload.title,
            description: payload.description as string,
            teamId: payload.teamId,
            projectId,
            priority: payload.priority,
            startDate: payload.startDate
                ? new Date(payload.startDate)
                : null,
            dueDate: payload.dueDate
                ? new Date(payload.dueDate)
                : null,
            createdBy: user.userId,
        },
        include: {
            team: {
                select: {
                    id: true,
                    name: true,
                    slug: true,
                },
            },
            creator: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
            },
        },
    });

    return result;
};

const getAllTasks = async (
    projectId: string,
    query: IGetAllTasks,
    user: RequestWithUser
) => {

    //  Check Project
    const project = await prisma.project.findFirst({
        where: {
            id: projectId,
            deletedAt: null,
        },
    });

    if (!project) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Project not found"
        );
    }

    //  Check Organization Membership
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId: project.organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not an active member of this organization"
            );
        }
    }

    //  Pagination
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    // Search & Filter
    const whereConditions: Prisma.TaskWhereInput = {
        projectId,
        deletedAt: null,

        ...(query.status && {
            status: query.status,
        }),

        ...(query.priority && {
            priority: query.priority,
        }),

        ...(query.searchTerm && {
            OR: [
                {
                    title: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    description: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
            ],
        }),
    };

    // Get Tasks & Count
    const [tasks, total] = await Promise.all([
        prisma.task.findMany({
            where: whereConditions,
            skip,
            take: limit,
            orderBy: {
                createdAt: "desc",
            },
            include: {
                team: {
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                    },
                },
                creator: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
        }),

        prisma.task.count({
            where: whereConditions,
        }),
    ]);

    return {
        meta: {
            page,
            limit,
            total,
            totalPage: Math.ceil(total / limit),
        },
        data: tasks,
    };
};

const getSingleTask = async (
    taskId: string,
    user: RequestWithUser
) => {

    //  Check Task
    const task = await prisma.task.findFirst({
        where: {
            id: taskId,
            deletedAt: null,
        },
        include: {
            project: true,
            team: {
                select: {
                    id: true,
                    name: true,
                    slug: true,
                },
            },
            creator: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    imageUrl: true,
                },
            },
        },
    });

    if (!task || task.project.deletedAt !== null) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Task not found"
        );
    }

    //  Check Organization Membership
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId: task.project.organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not an active member of this organization"
            );
        }
    }

    return task;
};

export const TaskManagementService = {
    createTask,
    getAllTasks,
    getSingleTask
};