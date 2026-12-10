import { ProjectPriority, ProjectStatus, OrganizationStatus, OrganizationMemberStatus, OrganizationMemberRole, Role } from "../../../generated/prisma/enums";
import httpStatus from "http-status";
import { ICreateProject, IProjectQuery, IUpdateProject } from "./projects.interface";
import { RequestWithUser } from "../../middleware/checkAuth";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";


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
            OrganizationMemberRole.MANAGER,
        ];

        if (!allowedRoles.includes(membership.organizationRole)) {
            throw new AppError(httpStatus.FORBIDDEN, "You do not have permission to create a project");
        }
    }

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
            // status: payload.status ?? ProjectStatus.PLANNING,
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

export const ProjectService = {
    createProject,
    getAllProjects,
    getSingleProject,
    updateProject
};