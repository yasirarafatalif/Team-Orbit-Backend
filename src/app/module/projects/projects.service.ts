import { ProjectPriority, ProjectStatus, OrganizationStatus, OrganizationMemberStatus, OrganizationMemberRole, Role, TaskStatus, TaskPriority, SubscriptionStatus } from "../../../generated/prisma/enums";
import httpStatus from "http-status";
import { IAssignTeam, ICreateProject, IProjectQuery, IUpdateProject } from "./projects.interface";
import { RequestWithUser } from "../../middleware/checkAuth";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import { isAfter } from "date-fns";


// create projects
const createProject = async (
    organizationId: string,
    payload: ICreateProject,
    user: RequestWithUser
) => {
    //  Check organization
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
            status: OrganizationStatus.ACTIVE,
        },
    });

    if (!organization) {
        throw new AppError(httpStatus.NOT_FOUND, "Organization not found or inactive.");
    }

    //  Check organization membership and permission
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(httpStatus.FORBIDDEN, "You are not an active member of this organization");
        }

        const allowedRoles: OrganizationMemberRole[] = [
            OrganizationMemberRole.ORGANIZATION_OWNER,
            OrganizationMemberRole.ORGANIZATION_ADMIN,
        ];

        if (!allowedRoles.includes(membership.organizationRole)) {
            throw new AppError(httpStatus.FORBIDDEN, "You do not have permission to create a project");
        }

        // check subscription limit
        
        const now = new Date();

        const activeSubscription = await prisma.subscription.findFirst({
            where: {
                organizationId,
                status: SubscriptionStatus.ACTIVE,
            },
            include: {
                plan: true,
            },
            orderBy: {
                createdAt: "desc",
            },
        });

        // Check subscription validity
        const subscription =
            activeSubscription &&
                (!activeSubscription.endDate ||
                    isAfter(activeSubscription.endDate, now))
                ? activeSubscription
                : null;

        // Default limit without subscription = 1 project
        const projectLimit = subscription
            ? subscription.plan.maxProjects
            : 1;

        // null means unlimited
        if (projectLimit !== null) {
            const existingProjects = await prisma.project.count({
                where: {
                    organizationId,
                    deletedAt: null,
                },
            });

            if (existingProjects >= projectLimit) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    subscription
                        ? `Your ${subscription.plan.name} allows only ${projectLimit} projects. Please upgrade your plan.`
                        : "Without an active subscription, you can create only 1 project. Please subscribe to create more projects."
                );
            }
        }
    };

    //  Generate slug
    const baseSlug = payload.name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    let slug = baseSlug;
    let count = 1;

    while (
        await prisma.project.findFirst({
            where: {
                organizationId,
                slug,
            },
            select: { id: true },
        })
    ) {
        slug = `${baseSlug}-${count}`;
        count++;
    }

    // Create project
    const project = await prisma.project.create({
        data: {
            name: payload.name,
            slug,
            description: payload.description,
            priority: payload.priority ?? ProjectPriority.MEDIUM,
            startDate: payload.startDate ? new Date(payload.startDate) : null,
            dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
            organizationId,
            createdBy: user.userId,
        },
    });

    return project;
};



// get all projects
const getAllProjects = async (
    organizationId: string,
    query: IProjectQuery,
    user: RequestWithUser
) => {
    const {
        page = 1,
        limit = 10,
        searchTerm,
        status,
        priority,
        sortOrder = "desc",
    } = query;

    //  Check organization
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
            status: OrganizationStatus.ACTIVE,
        },
        select: {
            id: true,
        },
    });

    if (!organization) {
        throw new AppError(httpStatus.NOT_FOUND, "Organization not found or inactive");
    }

    //  Check membership
    if (user.role !== "SUPER_ADMIN") {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId,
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

    // Build filters
    const whereCondition = {
        organizationId,
        deletedAt: null,
        ...(status && { status }),
        ...(priority && { priority }),
        ...(searchTerm && {
            OR: [
                {
                    name: {
                        contains: searchTerm,
                        mode: "insensitive" as const,
                    },
                },
                {
                    slug: {
                        contains: searchTerm,
                        mode: "insensitive" as const,
                    },
                },
                {
                    description: {
                        contains: searchTerm,
                        mode: "insensitive" as const,
                    },
                },
            ],
        }),
    };

    // Pagination
    const skip = (page - 1) * limit;

    //  Get projects and total count
    const [projects, total] = await prisma.$transaction([
        prisma.project.findMany({
            where: whereCondition,
            skip,
            take: limit,
            orderBy: {
                createdAt: sortOrder,
            },
            include: {
                creator: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        imageUrl: true,
                    },
                },
                projectsTeams: {
                    include: {
                        team: {
                            select: {
                                id: true,
                                name: true,
                                slug: true,
                                _count: {
                                    select: {
                                        members: true,
                                    },
                                },
                            },
                        },
                    },
                },
            },
        }),

        prisma.project.count({
            where: whereCondition,
        }),
    ]);

    return {
        meta: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
        data: projects,
    };
};

// get single projects
const getSingleProject = async (
    projectId: string,
    user: RequestWithUser
) => {
    //  Find project
    const project = await prisma.project.findFirst({
        where: {
            id: projectId,
            deletedAt: null,
        },
        include: {
            organization: {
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
            projectsTeams: {
                include: {
                    team: {
                        include: {
                            members: {
                                include: {
                                    user: {
                                        select: {
                                            id: true,
                                            name: true,
                                            email: true,
                                            imageUrl: true,
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
    });

    if (!project) {
        throw new AppError(httpStatus.NOT_FOUND, "Project not found");
    }

    //  Check organization membership
    if (user.role !== "SUPER_ADMIN") {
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

    return project;
};


// patch projects information 
const updateProject = async (
    projectId: string,
    payload: IUpdateProject,
    user: RequestWithUser
) => {
    return await prisma.$transaction(async (tx) => {

        //  Check project
        const project = await tx.project.findFirst({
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

        //  Check organization membership
        if (user.role !== "SUPER_ADMIN") {
            const membership = await tx.organizationMember.findFirst({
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

            const allowedRoles: OrganizationMemberRole[] = [
                OrganizationMemberRole.ORGANIZATION_OWNER,
                OrganizationMemberRole.ORGANIZATION_ADMIN,
                OrganizationMemberRole.MANAGER,
            ];

            if (!allowedRoles.includes(membership.organizationRole)) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You do not have permission to update this project"
                );
            }
        }

        //  Validate dates
        const startDate = payload.startDate !== undefined
            ? payload.startDate
                ? new Date(payload.startDate)
                : null
            : project.startDate;

        const dueDate = payload.dueDate !== undefined
            ? payload.dueDate
                ? new Date(payload.dueDate)
                : null
            : project.dueDate;

        if (startDate && dueDate && dueDate < startDate) {
            throw new AppError(
                httpStatus.BAD_REQUEST,
                "Due date cannot be earlier than start date"
            );
        }

        // Update project
        const updatedProject = await tx.project.update({
            where: {
                id: projectId,
            },
            data: {
                ...payload,
                startDate,
                dueDate,
            },
        });

        return updatedProject;
    });
};


// assign team projects

const assignTeamToProject = async (
    projectId: string,
    payload: IAssignTeam,
    user: RequestWithUser
) => {
    return await prisma.$transaction(async (tx) => {

        // Check Project
        const project = await tx.project.findFirst({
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

        // projects status check 


        //  Check Team
        const team = await tx.team.findFirst({
            where: {
                id: payload.teamId,
                deletedAt: null,
            },
        });

        if (!team) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Team not found"
            );
        }

        // team status check

        //  Check same organization
        if (project.organizationId !== team.organizationId) {
            throw new AppError(
                httpStatus.BAD_REQUEST,
                "Team does not belong to this organization"
            );
        }

        // organizations status

        //  Check Permission
        if (user.role !== Role.SUPER_ADMIN) {

            const membership = await tx.organizationMember.findFirst({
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

            const allowedRoles: OrganizationMemberRole[] = [
                OrganizationMemberRole.ORGANIZATION_OWNER,
                OrganizationMemberRole.ORGANIZATION_ADMIN,
                OrganizationMemberRole.MANAGER,
            ];

            if (!allowedRoles.includes(membership.organizationRole)) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You do not have permission to assign teams"
                );
            }
        }

        //  Check Existing Assignment
        const existingAssignment = await tx.projectTeam.findUnique({
            where: {
                projectId_teamId: {
                    projectId,
                    teamId: payload.teamId,
                },
            },
        });

        if (existingAssignment) {
            throw new AppError(
                httpStatus.CONFLICT,
                "Team is already assigned to this project"
            );
        }

        // Assign Team
        const result = await tx.projectTeam.create({
            data: {
                projectId,
                teamId: payload.teamId,
            },
            include: {
                team: true,
            },
        });

        return result;
    });
};


// get assign team projects

const getProjectTeams = async (
    projectId: string,
    user: RequestWithUser
) => {

    // Check Project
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

    // 2. Check Organization Membership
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

    // Get Assigned Teams
    const result = await prisma.projectTeam.findMany({
        where: {
            projectId,
        },
        include: {
            team: {
                include: {
                    members: {
                        include: {
                            user: {
                                select: {
                                    id: true,
                                    email: true,
                                    imageUrl: true,
                                },
                            },
                        },
                    },
                    _count: {
                        select: {
                            members: true,
                        },
                    },
                },
            },
        },
        orderBy: {
            assignedAt: "desc",
        },
    });

    return result;
};

// get single team projects

const getSingleProjectTeam = async (
    projectId: string,
    teamId: string,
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

    // Check Organization Membership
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

    //  Find Assigned Team
    const result = await prisma.projectTeam.findFirst({
        where: {
            projectId,
            teamId,
        },
        include: {
            team: {
                include: {
                    members: {
                        include: {
                            user: {
                                select: {
                                    id: true,
                                    email: true,
                                    imageUrl: true,
                                },
                            },
                        },
                    },
                    _count: {
                        select: {
                            members: true,
                        },
                    },
                },
            },
        },
    });

    if (!result) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Team is not assigned to this project"
        );
    }

    return result;
};


// delete projects

const deleteProject = async (
    projectId: string,
    user: RequestWithUser
) => {
    // Check project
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

    //  Check organization membership
    if (user.role !== Role.SUPER_ADMIN) {
        const member = await prisma.organizationMember.findFirst({
            where: {
                organizationId: project.organizationId,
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
            OrganizationMemberRole.ORGANIZATION_OWNER,
            OrganizationMemberRole.ORGANIZATION_ADMIN,
        ];

        if (!allowedRoles.includes(member.organizationRole)) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You do not have permission to delete this project"
            );
        }
    }

    //  Soft delete
    const result = await prisma.project.update({
        where: {
            id: projectId,
        },
        data: {
            deletedAt: new Date(),
        },
    });

    return result;
};


// get overview

const getProjectOverview = async (
    projectId: string,
    user: RequestWithUser
) => {
    //  Check project
    const project = await prisma.project.findFirst({
        where: {
            id: projectId,
            deletedAt: null,
        },
        include: {
            organization: {
                select: {
                    id: true,
                    name: true,
                    slug: true,
                },
            },
            projectsTeams: {
                where: {
                    team: {
                        deletedAt: null,
                    },
                },
                include: {
                    team: {
                        select: {
                            id: true,
                            name: true,
                            slug: true,
                            description: true,
                        },
                    },
                },
            },
        },
    });

    if (!project) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Project not found"
        );
    }

    //  Check organization membership
    if (user.role !== Role.SUPER_ADMIN) {
        const member = await prisma.organizationMember.findFirst({
            where: {
                organizationId: project.organizationId,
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
    }

    //  Get task statistics
    const taskStatistics = await prisma.task.groupBy({
        by: ["status"],
        where: {
            projectId,
            deletedAt: null,
        },
        _count: {
            id: true,
        },
    });

    //  Calculate task counts
    const totalTasks = taskStatistics.reduce(
        (total, item) => total + item._count.id,
        0
    );

    const getCount = (status: TaskStatus) =>
        taskStatistics.find(item => item.status === status)?._count.id || 0;

    const completedTasks = getCount(TaskStatus.DONE);
    const todoTasks = getCount(TaskStatus.TODO);
    const inProgressTasks = getCount(TaskStatus.IN_PROGRESS);
    const inReviewTasks = getCount(TaskStatus.IN_REVIEW);
    const cancelledTasks = getCount(TaskStatus.BLOCKED);

    const completionPercentage = totalTasks
        ? Number(((completedTasks / totalTasks) * 100).toFixed(2))
        : 0;

    // Return overview
    return {
        project: {
            id: project.id,
            name: project.name,
            slug: project.slug,
            description: project.description,
            coverImage: project.coverImage,
            status: project.status,
            priority: project.priority,
            startDate: project.startDate,
            dueDate: project.dueDate,
            createdAt: project.createdAt,
        },

        organization: project.organization,

        assignedTeams: project.projectsTeams.map(
            item => item.team
        ),

        taskStatistics: {
            totalTasks,
            completedTasks,
            todoTasks,
            inProgressTasks,
            inReviewTasks,
            cancelledTasks,
            completionPercentage,
        },
    };
};

// projects getProjectStatistics
const getProjectStatistics = async (
    projectId: string,
    user: RequestWithUser
) => {
    // Check project
    const project = await prisma.project.findFirst({
        where: {
            id: projectId,
            deletedAt: null,
        },
        select: {
            id: true,
            name: true,
            status: true,
            organizationId: true,
        },
    });

    if (!project) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Project not found"
        );
    }

    // Check organization membership
    if (user.role !== Role.SUPER_ADMIN) {
        const member = await prisma.organizationMember.findFirst({
            where: {
                organizationId: project.organizationId,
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
    }

    // Get task statistics by status
    const statusStatistics = await prisma.task.groupBy({
        by: ["status"],
        where: {
            projectId,
            deletedAt: null,
        },
        _count: {
            id: true,
        },
    });

    //  Get task statistics by priority
    const priorityStatistics = await prisma.task.groupBy({
        by: ["priority"],
        where: {
            projectId,
            deletedAt: null,
        },
        _count: {
            id: true,
        },
    });

    //  Calculate total tasks
    const totalTasks = statusStatistics.reduce(
        (total, item) => total + item._count.id,
        0
    );

    const getStatusCount = (status: TaskStatus) =>
        statusStatistics.find(
            item => item.status === status
        )?._count.id || 0;

    const getPriorityCount = (priority: TaskPriority) =>
        priorityStatistics.find(
            item => item.priority === priority
        )?._count.id || 0;

    const completedTasks = getStatusCount(TaskStatus.DONE);

    const completionPercentage = totalTasks
        ? Number(((completedTasks / totalTasks) * 100).toFixed(2))
        : 0;

    //  Return statistics
    return {
        project: {
            id: project.id,
            name: project.name,
            status: project.status,
        },

        overview: {
            totalTasks,
            completedTasks,
            todoTasks: getStatusCount(TaskStatus.TODO),
            inProgressTasks: getStatusCount(TaskStatus.IN_PROGRESS),
            inReviewTasks: getStatusCount(TaskStatus.IN_REVIEW),
            blockedTasks: getStatusCount(TaskStatus.BLOCKED),
            completionPercentage,
        },

        priorityStatistics: {
            low: getPriorityCount(TaskPriority.LOW),
            medium: getPriorityCount(TaskPriority.MEDIUM),
            high: getPriorityCount(TaskPriority.HIGH),
            urgent: getPriorityCount(TaskPriority.URGENT),
        },
    };
};

export const ProjectService = {
    createProject,
    getAllProjects,
    getSingleProject,
    updateProject,
    assignTeamToProject,
    getProjectTeams,
    getSingleProjectTeam,
    deleteProject,
    getProjectOverview,
    getProjectStatistics,
};