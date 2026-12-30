
import httpStatus from "http-status";
import { Role, OrganizationMemberStatus, OrganizationMemberRole, ProjectStatus, TeamMemberStatus } from "../../../generated/prisma/enums";
import { ICreateTask, IGetAllTasks, IGetMyTasks, IGetTeamTasks, IUpdateTask } from "./task-management.interface";
import { AppError } from "../../utils/AppError";
import { RequestWithUser } from "../../middleware/checkAuth";
import { prisma } from "../../lib/prisma";
import { Prisma } from "../../../generated/prisma/client";
import { AuditLogService } from "../audit-log/audit-log.service";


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

    const result = await prisma.$transaction(async (tx) => {
        const task = await tx.task.create({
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

        await AuditLogService.createAuditLog(
            {
                actorId: user.userId,
                action: "TASK_CREATED",
                entity: "TASK",
                entityId: task.id,
                description: `Task "${task.title}" was created.`,
                metadata: {
                    projectId,
                    teamId: payload.teamId,
                    taskTitle: task.title,
                    priority: task.priority,
                },
            },
            tx
        );

        return task;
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

const updateTask = async (
    taskId: string,
    payload: IUpdateTask,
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
        },
    });

    if (!task || task.project.deletedAt !== null) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Task not found"
        );
    }

    //  Check Project Status
    if (
        task.project.status === ProjectStatus.COMPLETED ||
        task.project.status === ProjectStatus.ARCHIVED
    ) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            `Cannot update task because project is ${task.project.status.toLowerCase()}`
        );
    }

    //  Check Organization Membership
    let membership = null;

    if (user.role !== Role.SUPER_ADMIN) {
        membership = await prisma.organizationMember.findFirst({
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

        // Check Permission
        if (
            membership.organizationRole !== OrganizationMemberRole.MANAGER &&
            membership.organizationRole !== OrganizationMemberRole.ORGANIZATION_OWNER &&
            membership.organizationRole !== OrganizationMemberRole.ORGANIZATION_ADMIN
        ) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You do not have permission to update this task"
            );
        }
    }

    //  Check Team (if teamId provided)
    if (payload.teamId) {
        const team = await prisma.team.findFirst({
            where: {
                id: payload.teamId,
                organizationId: task.project.organizationId,
                deletedAt: null,
            },
        });

        if (!team) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Team not found"
            );
        }

        const assignedTeam = await prisma.projectTeam.findFirst({
            where: {
                projectId: task.projectId,
                teamId: payload.teamId,
            },
        });

        if (!assignedTeam) {
            throw new AppError(
                httpStatus.BAD_REQUEST,
                "This team is not assigned to the project"
            );
        }
    }

    //  Check Dates
    const startDate = payload.startDate !== undefined
        ? payload.startDate
        : task.startDate?.toISOString() ?? null;

    const dueDate = payload.dueDate !== undefined
        ? payload.dueDate
        : task.dueDate?.toISOString() ?? null;

    if (
        startDate &&
        dueDate &&
        new Date(dueDate) < new Date(startDate)
    ) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Due date cannot be earlier than start date"
        );
    }


    // Update Task + Audit Log
    const result = await prisma.$transaction(async (tx) => {
        const updatedTask = await tx.task.update({
            where: {
                id: taskId,
            },
            data: {
                ...(payload.title !== undefined && {
                    title: payload.title,
                }),

                ...(payload.description !== undefined && {
                    description: payload.description,
                }),

                ...(payload.teamId !== undefined && {
                    teamId: payload.teamId,
                }),

                ...(payload.priority !== undefined && {
                    priority: payload.priority,
                }),

                ...(payload.status !== undefined && {
                    status: payload.status,
                }),

                ...(payload.startDate !== undefined && {
                    startDate: payload.startDate
                        ? new Date(payload.startDate)
                        : null,
                }),

                ...(payload.dueDate !== undefined && {
                    dueDate: payload.dueDate
                        ? new Date(payload.dueDate)
                        : null,
                }),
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

        await AuditLogService.createAuditLog(
            {
                actorId: user.userId,
                action: "TASK_UPDATED",
                entity: "TASK",
                entityId: updatedTask.id,
                description: `Task "${updatedTask.title}" was updated.`,
                metadata: {
                    projectId: task.projectId,
                    teamId: updatedTask.teamId,
                    changes: {
                        ...(payload.title !== undefined && {
                            title: {
                                previous: task.title,
                                new: updatedTask.title,
                            },
                        }),
                        ...(payload.description !== undefined && {
                            description: {
                                previous: task.description,
                                new: updatedTask.description,
                            },
                        }),
                        ...(payload.teamId !== undefined && {
                            teamId: {
                                previous: task.teamId,
                                new: updatedTask.teamId,
                            },
                        }),
                        ...(payload.priority !== undefined && {
                            priority: {
                                previous: task.priority,
                                new: updatedTask.priority,
                            },
                        }),
                        ...(payload.status !== undefined && {
                            status: {
                                previous: task.status,
                                new: updatedTask.status,
                            },
                        }),
                        ...(payload.startDate !== undefined && {
                            startDate: {
                                previous: task.startDate,
                                new: updatedTask.startDate,
                            },
                        }),
                        ...(payload.dueDate !== undefined && {
                            dueDate: {
                                previous: task.dueDate,
                                new: updatedTask.dueDate,
                            },
                        }),
                    },
                },
            },
            tx
        );

        return updatedTask;
    });

    return result;

};


const deleteTask = async (
    taskId: string,
    user: RequestWithUser
) => {
    //  Check task
    const task = await prisma.task.findFirst({
        where: {
            id: taskId,
            deletedAt: null,
        },
        include: {
            project: true,
        },
    });

    if (!task || task.project.deletedAt) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Task not found"
        );
    }

    //  Check organization membership
    if (user.role !== Role.SUPER_ADMIN) {
        const member = await prisma.organizationMember.findFirst({
            where: {
                organizationId: task.project.organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!member) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not an active member of this organization"
            );
        }

        //  Check permission
        const allowedRoles: OrganizationMemberRole[] = [
            OrganizationMemberRole.MANAGER,
            OrganizationMemberRole.ORGANIZATION_ADMIN,
            OrganizationMemberRole.ORGANIZATION_OWNER,
        ];

        if (!allowedRoles.includes(member.organizationRole)) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You do not have permission to delete this task"
            );
        }
    }

    //  Soft delete task
    const result = await prisma.$transaction(async (tx) => {
        const deletedTask = await tx.task.update({
            where: {
                id: taskId,
            },
            data: {
                deletedAt: new Date(),
            },
        });

        await AuditLogService.createAuditLog(
            {
                actorId: user.userId,
                action: "TASK_DELETED",
                entity: "TASK",
                entityId: deletedTask.id,
                description: `Task "${task.title}" was deleted.`,
                metadata: {
                    projectId: task.projectId,
                    teamId: task.teamId,
                    taskTitle: task.title,
                    previousStatus: task.status,
                    previousPriority: task.priority,
                },
            },
            tx
        );

        return deletedTask;
    });

    return result;
};


const getMyTasks = async (
    query: IGetMyTasks,
    user: RequestWithUser
) => {
    const { searchTerm, status, priority } = query;

    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const whereConditions: Prisma.TaskWhereInput = {
        deletedAt: null,
        project: {
            deletedAt: null,
        },
        team: {
            deletedAt: null,
            members: {
                some: {
                    userId: user.userId,
                },
            },
        },
    };

    if (status) {
        whereConditions.status = status;
    }

    if (priority) {
        whereConditions.priority = priority;
    }

    if (searchTerm) {
        whereConditions.OR = [
            {
                title: {
                    contains: searchTerm,
                    mode: "insensitive",
                },
            },
            {
                description: {
                    contains: searchTerm,
                    mode: "insensitive",
                },
            },
        ];
    }

    const [tasks, total] = await Promise.all([
        prisma.task.findMany({
            where: whereConditions,
            skip,
            take: limit,
            orderBy: {
                createdAt: "desc",
            },
            include: {
                project: {
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                    },
                },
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

// Team Task 
const getTeamTasks = async (
    teamId: string,
    query: IGetTeamTasks,
    user: RequestWithUser
) => {
    // Check Team
    const team = await prisma.team.findFirst({
        where: {
            id: teamId,
            deletedAt: null,
        },
        select: {
            id: true,
            name: true,
            organizationId: true,
        },
    });

    if (!team) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Team not found"
        );
    }

    // Check Organization Membership & Permission
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId: team.organizationId,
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

        const allowedRoles: OrganizationMemberRole[] = [
            OrganizationMemberRole.MANAGER,
            OrganizationMemberRole.ORGANIZATION_ADMIN,
            OrganizationMemberRole.ORGANIZATION_OWNER,
        ];

        const hasManagementPermission = allowedRoles.includes(
            membership.organizationRole
        );

        // Non-management users must be active Team Members
        if (!hasManagementPermission) {
            const teamMembership = await prisma.teamMember.findFirst({
                where: {
                    teamId,
                    userId: user.userId,
                    status: TeamMemberStatus.ACTIVE,
                },
            });

            if (!teamMembership) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You do not have permission to view this team's tasks"
                );
            }
        }
    }

    // Pagination
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    // Search & Filter
    const whereConditions: Prisma.TaskWhereInput = {
        teamId,
        deletedAt: null,

        project: {
            deletedAt: null,
        },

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
                project: {
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                    },
                },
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



export const TaskManagementService = {
    createTask,
    getAllTasks,
    getSingleTask,
    updateTask,
    deleteTask,
    getMyTasks,
    getTeamTasks,
};