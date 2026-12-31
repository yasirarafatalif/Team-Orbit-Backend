import httpStatus from 'http-status';
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import { IAcceptOrganization, ICreateOrganization, ICreateOrganizationInvitation, IGetPublicOrganizationsQuery, IOrganizationMemberQuery, IOrganizationRequestQuery, IQuery, IUpdateOrganization, IUpdateOrganizationStatus, } from "./organization.interface"
import { RequestWithUser } from '../../middleware/checkAuth';
import { OrganizationInvitationStatus, OrganizationMemberRole, OrganizationMemberStatus, OrganizationRequestStatus, OrganizationStatus, Role } from '../../../generated/prisma/enums';
import { UploadApiResponse } from 'cloudinary';
import { cloudinary } from '../../lib/cloudinary';
import { Prisma } from '../../../generated/prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { checkOrganizationAdminPermission } from '../../utils/Role-Check.utlis';
import { generateSlug } from '../../utils/Slug-generator';
import { AuditLogService } from '../audit-log/audit-log.service';


// Get All Public Organizations
const getPublicOrganizations = async (
    query: IGetPublicOrganizationsQuery
) => {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where = {
        status: OrganizationStatus.ACTIVE,
        deletedAt: null,

        ...(query.search && {
            OR: [
                {
                    name: {
                        contains: query.search,
                        mode: "insensitive" as const,
                    },
                },
                {
                    slug: {
                        contains: query.search,
                        mode: "insensitive" as const,
                    },
                },
                {
                    description: {
                        contains: query.search,
                        mode: "insensitive" as const,
                    },
                },
            ],
        }),
    };

    const [organizations, total] = await Promise.all([
        prisma.organization.findMany({
            where,
            skip,
            take: limit,
            orderBy: {
                createdAt: "desc",
            },
            select: {
                id: true,
                name: true,
                slug: true,
                description: true,
                logoUrl: true,
                createdAt: true,

                // Organization Creator
                createdByUser: {
                    select: {
                        id: true,
                        name: true,
                        imageUrl: true,
                    },
                },

                // Organization Statistics
                _count: {
                    select: {
                        members: {
                            where: {
                                status: OrganizationMemberStatus.ACTIVE,
                            },
                        },
                        teams: {
                            where: {
                                deletedAt: null,
                            },
                        },
                        projects: {
                            where: {
                                deletedAt: null,
                            },
                        },
                    },
                },

                // Organization Teams
                teams: {
                    where: {
                        deletedAt: null,
                    },
                    orderBy: {
                        createdAt: "desc",
                    },
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                        description: true,
                        createdAt: true,

                        _count: {
                            select: {
                                members: true,
                            },
                        },
                    },
                },
            },
        }),

        prisma.organization.count({
            where,
        }),
    ]);

    return {
        meta: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },

        data: organizations.map((organization) => ({
            id: organization.id,
            name: organization.name,
            slug: organization.slug,
            description: organization.description,
            logoUrl: organization.logoUrl,
            createdAt: organization.createdAt,

            createdBy: organization.createdByUser,

            statistics: {
                totalMembers: (organization as typeof organization & {
                    _count: { members: number; teams: number; projects: number };
                })._count.members,
                totalTeams: (organization as typeof organization & {
                    _count: { members: number; teams: number; projects: number };
                })._count.teams,
                totalProjects: (organization as typeof organization & {
                    _count: { members: number; teams: number; projects: number };
                })._count.projects,
            },

            teams: (organization as typeof organization & {
                teams: {
                    id: string;
                    name: string;
                    slug: string;
                    description: string | null;
                    createdAt: Date;
                    _count: { members: number };
                }[];
            }).teams.map((team) => ({
                id: team.id,
                name: team.name,
                slug: team.slug,
                description: team.description,
                createdAt: team.createdAt,
                totalMembers: team._count.members,
            })),
        })),
    };
};

// Get Single Public Organization
const getPublicOrganizationDetails = async (
    organizationId: string
) => {
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            status: OrganizationStatus.ACTIVE,
            deletedAt: null,
        },

        select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            logoUrl: true,
            createdAt: true,
            updatedAt: true,

            // Organization Creator
            createdByUser: {
                select: {
                    id: true,
                    name: true,
                    imageUrl: true,
                },
            },

            // Organization Statistics
            _count: {
                select: {
                    members: {
                        where: {
                            status: OrganizationMemberStatus.ACTIVE,
                        },
                    },
                    teams: {
                        where: {
                            deletedAt: null,
                        },
                    },
                    projects: {
                        where: {
                            deletedAt: null,
                        },
                    },
                },
            },

            // Organization Teams
            teams: {
                where: {
                    deletedAt: null,
                },

                orderBy: {
                    createdAt: "desc",
                },

                select: {
                    id: true,
                    name: true,
                    slug: true,
                    description: true,
                    createdAt: true,
                    updatedAt: true,

                    // Team Statistics
                    _count: {
                        select: {
                            members: true,
                            projectAssignments: true,
                            task: true,
                        },
                    },
                },
            },

            // Organization Projects
            projects: {
                where: {
                    deletedAt: null,
                },

                orderBy: {
                    createdAt: "desc",
                },

                select: {
                    id: true,
                    name: true,
                    slug: true,
                    description: true,
                    status: true,
                    priority: true,
                    createdAt: true,

                    _count: {
                        select: {
                            tasks: true,
                            projectsTeams: true,
                        },
                    },
                },
            },
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Public organization not found"
        );
    }

    return {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        description: organization.description,
        logoUrl: organization.logoUrl,
        createdAt: organization.createdAt,
        updatedAt: organization.updatedAt,

        createdBy: organization.createdByUser,

        statistics: {
            totalMembers: (organization as typeof organization & {
                _count: { members: number; teams: number; projects: number };
            })._count.members,
            totalTeams: (organization as typeof organization & {
                _count: { members: number; teams: number; projects: number };
            })._count.teams,
            totalProjects: (organization as typeof organization & {
                _count: { members: number; teams: number; projects: number };
            })._count.projects,
        },

        teams: (organization as typeof organization & {
            teams: Prisma.TeamGetPayload<{
                select: {
                    id: true;
                    name: true;
                    slug: true;
                    description: true;
                    createdAt: true;
                    updatedAt: true;
                    _count: {
                        select: {
                            members: true;
                            projectsTeams: true;
                            task: true;
                        };
                    };
                };
            }>[];
        }).teams.map((team) => ({
            id: team.id,
            name: team.name,
            slug: team.slug,
            description: team.description,
            createdAt: team.createdAt,
            updatedAt: team.updatedAt,

            statistics: {
                totalMembers: team._count.members,
                totalProjects: team._count.projectAssignments,
                totalTasks: team._count.task,
            },
        })),

        projects: (organization as typeof organization & {
            projects: Prisma.ProjectGetPayload<{
                select: {
                    id: true;
                    name: true;
                    slug: true;
                    description: true;
                    status: true;
                    priority: true;
                    createdAt: true;
                    _count: { select: { tasks: true; projectsTeams: true } };
                };
            }>[];
        }).projects.map((project) => ({
            id: project.id,
            name: project.name,
            slug: project.slug,
            description: project.description,
            status: project.status,
            priority: project.priority,
            createdAt: project.createdAt,

            statistics: {
                totalTasks: project._count.tasks,
                totalTeams: project._count.projectsTeams,
            },
        })),
    };
};

const applyForOrganization = async (
    payload: ICreateOrganization,
    user: RequestWithUser,
    logoBuffer: Buffer
) => {
    const { name, slug, description } = payload;

    // user find to our database

    const isUserExist = await prisma.user.findUnique({
        where: {
            email: user.email,
        },
    });

    if (!isUserExist) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User does not exist."
        );
    }

    if (isUserExist.status === "BLOCKED") {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been blocked. Please contact support."
        );
    }

    if (!isUserExist.emailVerified) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your email is not verified. Please verify your email first."
        );
    }

    if (isUserExist.isDeleted || isUserExist.status === "DELETED") {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been deleted. Please contact support."
        );
    };

    const baseSlug = generateSlug(name);


    //  Check pending application by this user
    const isPendingRequest =
        await prisma.organizationRequest.findFirst({
            where: {
                applicantId: isUserExist.id,
                status: OrganizationRequestStatus.PENDING,
            },
        });

    if (isPendingRequest) {
        throw new AppError(
            httpStatus.CONFLICT,
            "You already have a pending organization application."
        );
    }
    // Check organization slug
    const isSlugExist = await prisma.organization.findUnique({
        where: {
            slug: baseSlug,
        },
    });

    if (isSlugExist) {
        throw new AppError(
            httpStatus.CONFLICT,
            "Organization slug already exists!"
        );
    }

    //  Check pending request with same slug
    const isRequestSlugExist =
        await prisma.organizationRequest.findFirst({
            where: {
                slug: baseSlug,
                status: OrganizationRequestStatus.PENDING,
            },
        });

    if (isRequestSlugExist) {
        throw new AppError(
            httpStatus.CONFLICT,
            "This organization slug is already requested."
        );
    }


    // logo update on cloudinary 

    const cloudinaryResult = await new Promise<UploadApiResponse>(
        (resolve, reject) => {
            cloudinary.uploader
                .upload_stream(
                    {
                        resource_type: "auto",
                    },

                    async (error, result) => {
                        if (error) {
                            return reject(error);
                        }

                        if (!result) {
                            return reject(new Error("No result returned from Cloudinary"));
                        }

                        resolve(result);
                    },
                )
                .end(logoBuffer);
        },
    );


    try {
        const result = await prisma.$transaction(async (tx) => {

            // Create organization request
            const organizationRequest = await tx.organizationRequest.create({
                data: {
                    name,
                    slug: baseSlug,
                    description: description as string,
                    applicantId: isUserExist.id,
                    logoPublicId: cloudinaryResult.public_id,
                    logoUrl: cloudinaryResult.secure_url,
                    status: OrganizationRequestStatus.PENDING,
                },
            });

            // Create Audit Log
            await AuditLogService.createAuditLog({
                actorId: isUserExist.id,
                action: "ORGANIZATION_APPLICATION_SUBMITTED",
                entity: "ORGANIZATION_REQUEST",
                entityId: organizationRequest.id,
                description: `User submitted an application to create organization "${name}".`,
                metadata: {
                    organizationName: name,
                    organizationSlug: baseSlug,
                    applicantId: isUserExist.id,
                    status: organizationRequest.status,
                    logoUrl: organizationRequest.logoUrl,
                },
            }, tx);

            return organizationRequest;
        });

        return result;

    } catch (error) {

        // Cleanup uploaded Cloudinary image if database transaction fails
        try {
            await cloudinary.uploader.destroy(
                cloudinaryResult.public_id
            );
        } catch (cleanupError) {
            console.error(
                "Failed to cleanup organization logo:",
                cleanupError
            );
        }

        throw error;
    }


};

const createOrganization = async (
    payload: ICreateOrganization,
    user: RequestWithUser,
    logoBuffer: Buffer
) => {
    const { name, slug, description, logoPublicId, logoUrl } = payload;

    //validate role

    if (user.role !== Role.ORGANIZATION_OWNER && user.role !== Role.SUPER_ADMIN) {
        throw new AppError(httpStatus.FORBIDDEN, "You are not authorized to create an organizations.")
    }

    // Check existing slug
    const isSlugExist = await prisma.organization.findUnique({
        where: {
            slug: slug,
        },
    });

    if (isSlugExist) {
        throw new AppError(httpStatus.CONFLICT, "Organization slug already exists!");
    }

    // logo update on cloudinary 

    const cloudinaryResult = await new Promise<UploadApiResponse>(
        (resolve, reject) => {
            cloudinary.uploader
                .upload_stream(
                    {
                        resource_type: "auto",
                    },

                    async (error, result) => {
                        if (error) {
                            return reject(error);
                        }

                        if (!result) {
                            return reject(new Error("No result returned from Cloudinary"));
                        }

                        resolve(result);
                    },
                )
                .end(logoBuffer);
        },
    );

    // Create Organization
    const result = await prisma.$transaction(async (tx) => {
        const organization = await tx.organization.create({
            data: {
                name: name,
                slug: slug,
                description: description || "",
                logoPublicId: cloudinaryResult.public_id || "",
                logoUrl: cloudinaryResult.secure_url || "",
                createdBy: user?.userId,
            },
            omit: {
                deletedAt: true
            }
        });

        return organization;
    });

    return result;
};

const getMyOrganizations = async (
    query: IQuery,
    user: RequestWithUser,
) => {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const searchTerm = query.searchTerm || "";

    const sortBy = query.sortBy || "createdAt";
    const sortOrder = query.sortOrder || "desc";

    const whereConditions: Prisma.OrganizationWhereInput = {
        createdBy: user.userId,
        deletedAt: null,
        ...(searchTerm && {
            OR: [
                {
                    name: {
                        contains: searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    slug: {
                        contains: searchTerm,
                        mode: "insensitive",
                    },
                },
            ],
        }),
    };

    const orderBy: Prisma.OrganizationOrderByWithRelationInput = {
        [sortBy]: sortOrder,
    };

    const [organizations, total] = await prisma.$transaction([
        prisma.organization.findMany({
            where: whereConditions,
            skip,
            take: limit,
            orderBy,
        }),

        prisma.organization.count({
            where: whereConditions,
        }),
    ]);

    return {
        meta: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
        data: organizations,
    };
};

const getSingleOrganization = async (
    organizationId: string,
    user: RequestWithUser,
) => {
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found!",
        );
    }

    // Access control
    if (
        user.role !== Role.SUPER_ADMIN &&
        organization.createdBy !== user.userId
    ) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "You are not authorized to access this organization.",
        );
    }

    return organization;
};

const getOrganizationInvitations = async (
    organizationId: string,
    query: IQuery,
    user: RequestWithUser
) => {
    // Verify organization
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
        },
        select: {
            id: true,
            name: true,
            slug: true,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }

    // Verify requester membership
    const requesterMembership = await prisma.organizationMember.findFirst({
        where: {
            organizationId,
            userId: user.userId,
        },
        select: {
            organizationRole: true,
        },
    });

    if (!requesterMembership) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "You are not a member of this organization"
        );
    }

    // Only Owner and Admin can view invitations
    const allowedRoles: OrganizationMemberRole[] = [
        OrganizationMemberRole.ORGANIZATION_OWNER,
        OrganizationMemberRole.ORGANIZATION_ADMIN,
        OrganizationMemberRole.MEMBER,
    ];

    if (
        !allowedRoles.includes(
            requesterMembership.organizationRole
        )
    ) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "You don't have permission to view organization invitations"
        );
    }

    // Pagination
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(
        100,
        Math.max(1, Number(query.limit) || 10)
    );
    const skip = (page - 1) * limit;

    // Build filters
    const where = {
        organizationId,

        ...(query.status && {
            status: query.status as OrganizationInvitationStatus,
        }),

        ...(query.searchTerm && {
            email: {
                contains: query.searchTerm.trim(),
                mode: "insensitive" as const,
            },
        }),
    };

    // Fetch invitations and count
    const [invitations, total] = await prisma.$transaction([
        prisma.organizationInvitation.findMany({
            where,
            skip,
            take: limit,
            orderBy: {
                createdAt: "desc",
            },
            select: {
                id: true,
                email: true,
                organizationRole: true,
                status: true,
                expiresAt: true,
                acceptedAt: true,
                createdAt: true,

                invitedBy: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        imageUrl: true,
                    },
                },
            },
        }),

        prisma.organizationInvitation.count({
            where,
        }),
    ]);

    // Return result
    return {
        organization,
        meta: {
            page,
            limit,
            total,
            totalPage: Math.ceil(total / limit),
        },
        data: invitations,
    };
};


const getSingleOrganizationInvitation = async (
    organizationId: string,
    invitationId: string,
    user: RequestWithUser
) => {
    // Verify organization
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
        },
        select: {
            id: true,
            name: true,
            slug: true,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    };

    // Find invitation inside this organization
    const invitation = await prisma.organizationInvitation.findFirst({
        where: {
            id: invitationId,
            organizationId,
        },
        select: {
            id: true,
            email: true,
            organizationRole: true,
            status: true,
            expiresAt: true,
            acceptedAt: true,
            createdAt: true,
            updatedAt: true,

            organization: {
                select: {
                    id: true,
                    name: true,
                    slug: true,
                    logoUrl: true,
                },
            },

            invitedBy: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    imageUrl: true,
                },
            },
        },
    });

    if (!invitation) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization invitation not found"
        );
    }

    return invitation;
};

// get all members in organizations
const getOrganizationMembers = async (
    organizationId: string,
    query: IOrganizationMemberQuery,
    user: RequestWithUser
) => {
    const page = Math.max(Number(query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100);
    const skip = (page - 1) * limit;

    // user status check


    // Check organization
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
            status: OrganizationMemberStatus.ACTIVE,
        }
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found."
        );
    };
    if (organization.status !== OrganizationStatus.ACTIVE) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not active."
        );
    };

    // Check requester membership
    const isSuperAdmin = user.role === Role.SUPER_ADMIN;

    if (!isSuperAdmin) {
        const requesterMembership =
            await prisma.organizationMember.findFirst({
                where: {
                    organizationId: organization.id,
                    userId: user.userId
                },
            });

        if (!requesterMembership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not a member of this organization."
            );
        }

        if (
            requesterMembership.status !== OrganizationMemberStatus.ACTIVE
        ) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Your organization membership is suspended."
            );
        }
    }

    // 3. Build filters
    const where = {
        organizationId,

        ...(query.organizationRole && {
            organizationRole: query.organizationRole,
        }),

        ...(query.status && {
            status: query.status,
        }),

        user: {
            isDeleted: false,

            ...(query.searchTerm && {
                OR: [
                    {
                        name: {
                            contains: query.searchTerm,
                            mode: "insensitive" as const,
                        },
                    },
                    {
                        email: {
                            contains: query.searchTerm,
                            mode: "insensitive" as const,
                        },
                    },
                ],
            }),
        },
    };

    //  Fetch members and count
    const [members, total] = await prisma.$transaction([
        prisma.organizationMember.findMany({
            where,
            skip,
            take: limit,
            orderBy: {
                joinedAt: query.sortOrder || "desc",
            },
            select: {
                id: true,
                organizationId: true,
                userId: true,
                organizationRole: true,
                status: true,
                joinedAt: true,
                updatedAt: true,

                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        imageUrl: true,
                    },
                },
            },
        }),

        prisma.organizationMember.count({
            where,
        }),
    ]);

    return {
        organization,
        meta: {
            page,
            limit,
            total,
            totalPage: Math.ceil(total / limit),
        },
        data: members,
    };
};

// get single members in organizations
const getSingleOrganizationMember = async (
    organizationId: string,
    memberId: string,
    user: RequestWithUser
) => {
    //check login users status

    //  Check organization
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
            status: OrganizationStatus.ACTIVE,
        },
        select: {
            id: true,
            name: true,
            slug: true,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found or inactive."
        );
    }

    //  Check requester membership
    const isSuperAdmin = user.role === Role.SUPER_ADMIN;

    if (!isSuperAdmin) {
        const requesterMembership =
            await prisma.organizationMember.findUnique({
                where: {
                    organizationId_userId: {
                        organizationId,
                        userId: user.userId,
                    },
                },
                select: {
                    status: true,
                },
            });

        if (!requesterMembership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not a member of this organization."
            );
        }

        if (
            requesterMembership.status !== OrganizationMemberStatus.ACTIVE
        ) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Your organization membership is suspended."
            );
        }
    }

    //  Find member
    const member = await prisma.organizationMember.findFirst({
        where: {
            id: memberId,
            organizationId,
            user: {
                isDeleted: false,
            },
        },
        select: {
            id: true,
            organizationId: true,
            userId: true,
            organizationRole: true,
            status: true,
            joinedAt: true,
            updatedAt: true,

            user: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    imageUrl: true,
                },
            },
        },
    });

    if (!member) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization member not found."
        );
    }

    return {
        organization,
        member,
    };
};


// update organization status

const updateOrganizationStatus = async (
    organizationId: string,
    payload: IUpdateOrganizationStatus,
    user: RequestWithUser
) => {
    // Check User Role
    if (user.role !== Role.SUPER_ADMIN) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Only super admin can update organization status"
        );
    }

    // Find Organization
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }

    // Prevent unnecessary update
    if (organization.status === payload.status) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            `Organization is already ${payload.status}`
        );
    }

    return await prisma.$transaction(async (tx) => {

        // Update Organization Status
        const updatedOrganization = await tx.organization.update({
            where: {
                id: organizationId,
            },
            data: {
                status: payload.status,
            },
            select: {
                id: true,
                name: true,
                slug: true,
                status: true,
                updatedAt: true,
            },
        });

        // Create Audit Log
        await AuditLogService.createAuditLog({
            actorId: user.userId,
            action: "ORGANIZATION_STATUS_UPDATED",
            entity: "ORGANIZATION",
            entityId: updatedOrganization.id,
            description: `Organization "${updatedOrganization.name}" status was changed from ${organization.status} to ${updatedOrganization.status}.`,
            metadata: {
                organizationName: updatedOrganization.name,
                organizationSlug: updatedOrganization.slug,
                changes: {
                    status: {
                        previous: organization.status,
                        new: updatedOrganization.status,
                    },
                },
            },
        }, tx);

        return updatedOrganization;
    });
};

// update organization details
const updateOrganization = async (
    organizationId: string,
    payload: IUpdateOrganization,
    user: RequestWithUser,
    logoBuffer?: Buffer
) => {
    // Check Organization
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }

    // Check Organization Permission
    await checkOrganizationAdminPermission(
        prisma,
        organizationId,
        user.userId,
        user.role
    );

    // Check Empty Update
    if (
        Object.keys(payload).length === 0 &&
        !logoBuffer
    ) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "At least one field or logo is required to update"
        );
    }

    let cloudinaryResult: UploadApiResponse | undefined;

    // Upload New Logo
    if (logoBuffer) {
        cloudinaryResult = await new Promise<UploadApiResponse>(
            (resolve, reject) => {
                cloudinary.uploader
                    .upload_stream(
                        {
                            resource_type: "auto",
                            folder: "teamorbit/organizations",
                        },
                        (error, result) => {
                            if (error) {
                                return reject(error);
                            }

                            if (!result) {
                                return reject(
                                    new Error(
                                        "No result returned from Cloudinary"
                                    )
                                );
                            }

                            resolve(result);
                        }
                    )
                    .end(logoBuffer);
            }
        );
    }

    try {
        const updatedOrganization = await prisma.$transaction(async (tx) => {

            // Update Organization
            const updated = await tx.organization.update({
                where: {
                    id: organizationId,
                },
                data: {
                    ...payload,

                    ...(cloudinaryResult && {
                        logoPublicId: cloudinaryResult.public_id,
                        logoUrl: cloudinaryResult.secure_url,
                    }),
                },
                select: {
                    id: true,
                    name: true,
                    slug: true,
                    description: true,
                    logoUrl: true,
                    status: true,
                    updatedAt: true,
                },
            });

            // Create Audit Log
            await AuditLogService.createAuditLog({
                actorId: user.userId,
                action: "ORGANIZATION_UPDATED",
                entity: "ORGANIZATION",
                entityId: updated.id,
                description: `Organization "${updated.name}" was updated.`,
                metadata: {
                    organizationId: updated.id,
                    changes: {
                        name: payload.name !== undefined
                            ? {
                                previous: organization.name,
                                new: updated.name,
                            }
                            : undefined,

                        description: payload.description !== undefined
                            ? {
                                previous: organization.description,
                                new: updated.description,
                            }
                            : undefined,

                        logo: cloudinaryResult
                            ? {
                                previous: organization.logoUrl,
                                new: updated.logoUrl,
                            }
                            : undefined,
                    },
                },
            }, tx);

            return updated;
        });

        // Delete Previous Logo After Successful DB Update
        if (
            cloudinaryResult &&
            organization.logoPublicId
        ) {
            try {
                await cloudinary.uploader.destroy(
                    organization.logoPublicId
                );
            } catch (error) {
                console.error(
                    "Old organization logo deletion failed:",
                    error
                );
            }
        }

        return updatedOrganization;

    } catch (error: any) {
        // Delete Newly Uploaded Logo If DB Update Fails
        if (cloudinaryResult) {
            try {
                await cloudinary.uploader.destroy(
                    cloudinaryResult.public_id
                );
            } catch (deleteError) {
                console.error(
                    "New organization logo cleanup failed:",
                    deleteError
                );
            }
        }

        throw error;
    }
};

// Delete Organization

const deleteOrganization = async (
    organizationId: string,
    user: RequestWithUser
) => {
    // Find organization
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
        },
        select: {
            id: true,
            name: true,
            slug: true,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }

    // Check Organization Permission
    await checkOrganizationAdminPermission(
        prisma,
        organizationId,
        user.userId,
        user.role
    );

    return await prisma.$transaction(async (tx) => {

        // Soft delete organization
        const deletedOrganization = await tx.organization.update({
            where: {
                id: organizationId,
            },
            data: {
                deletedAt: new Date(),
            },
            select: {
                id: true,
                name: true,
                slug: true,
                deletedAt: true,
            },
        });

        // Create Audit Log
        await AuditLogService.createAuditLog({
            actorId: user.userId,
            action: "ORGANIZATION_DELETED",
            entity: "ORGANIZATION",
            entityId: deletedOrganization.id,
            description: `Organization "${deletedOrganization.name}" was deleted.`,
            metadata: {
                organizationId: deletedOrganization.id,
                organizationName: deletedOrganization.name,
                organizationSlug: deletedOrganization.slug,
                deletedAt: deletedOrganization.deletedAt?.toISOString(),
                deletionType: "SOFT_DELETE",
            },
        }, tx);

        return deletedOrganization;
    });
};

// My organizations requests
const getMyOrganizationRequests = async (
    query: IQuery,
    user: RequestWithUser,
) => {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const searchTerm = query.searchTerm || "";

    const sortBy = query.sortBy || "createdAt";
    const sortOrder = query.sortOrder || "desc";

    const whereConditions: Prisma.OrganizationRequestWhereInput = {
        applicantId: user.userId,
        ...(searchTerm && {
            OR: [
                {
                    name: {
                        contains: searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    slug: {
                        contains: searchTerm,
                        mode: "insensitive",
                    },
                },
            ],
        }),
    };

    const orderBy: Prisma.OrganizationRequestOrderByWithRelationInput = {
        [sortBy]: sortOrder,
    };

    const [requests, total] = await prisma.$transaction([
        prisma.organizationRequest.findMany({
            where: whereConditions,
            skip,
            take: limit,
            orderBy,
        }),

        prisma.organizationRequest.count({
            where: whereConditions,
        }),
    ]);

    return {
        meta: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
        data: requests,
    };
};


export const OrganizationServices = {
    deleteOrganization,
    getMyOrganizationRequests,
    updateOrganization,
    updateOrganizationStatus,
    getPublicOrganizations,
    getPublicOrganizationDetails,
    applyForOrganization,
    createOrganization,
    getMyOrganizations,
    getSingleOrganization,
    getOrganizationInvitations,
    getSingleOrganizationInvitation,
    getOrganizationMembers,
    getSingleOrganizationMember

}