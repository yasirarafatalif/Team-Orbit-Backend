import httpStatus from 'http-status';
import { OrganizationMemberRole, OrganizationRequestStatus, Prisma, Role } from "../../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { RequestWithUser } from "../../middleware/checkAuth";
import { AppError } from "../../utils/AppError";
import { IAcceptOrganization, IOrganizationQuery, IOrganizationRequestQuery, IUpdateOrganizationStatus } from "./super_admin.interface";
import { EmailService } from '../../utils/email.service';
import config from '../../config';



// get all organization with filters

const getAllOrganizations = async (query: IOrganizationQuery) => {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const searchTerm = query.searchTerm?.trim();
    const slug = query.slug?.trim();

    const whereConditions: Prisma.OrganizationWhereInput = {
        deletedAt: null,

        ...(query.status && {
            status: query.status,
        }),

        // Exact slug filter
        ...(slug && {
            slug: {
                equals: slug,
                mode: "insensitive",
            },
        }),

        // General search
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
                {
                    description: {
                        contains: searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    members: {
                        some: {
                            organizationRole:
                                OrganizationMemberRole.ORGANIZATION_OWNER,

                            user: {
                                OR: [
                                    {
                                        name: {
                                            contains: searchTerm,
                                            mode: "insensitive",
                                        },
                                    },
                                    {
                                        email: {
                                            contains: searchTerm,
                                            mode: "insensitive",
                                        },
                                    },
                                ],
                            },
                        },
                    },
                },
            ],
        }),
    };

    const [organizations, total] = await prisma.$transaction([
        prisma.organization.findMany({
            where: whereConditions,
            skip,
            take: limit,

            orderBy: {
                createdAt: "desc",
            },

            include: {
                members: {
                    where: {
                        organizationRole:
                            OrganizationMemberRole.ORGANIZATION_OWNER,
                    },
                    select: {
                        organizationRole: true,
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

                _count: {
                    select: {
                        members: true,
                        teams: true,
                        projects: true,
                    },
                },
            },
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
            totalPage: Math.ceil(total / limit),
        },

        data: organizations,
    };
};

// get single organization
const getSingleOrganization = async (organizationId: string) => {
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
        },
        include: {
            members: {
                where: {
                    organizationRole:
                        OrganizationMemberRole.ORGANIZATION_OWNER,
                },
                select: {
                    id: true,
                    organizationRole: true,
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                            imageUrl: true,
                        },
                    },
                },
                orderBy: {
                    joinedAt: "asc",
                },
            },
            _count: {
                select: {
                    members: true,
                    teams: true,
                    projects: true,
                },
            },
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }

    return organization;
};

// update organization
const updateOrganizationStatus = async (
    organizationId: string,
    payload: IUpdateOrganizationStatus
) => {
    const isOrganizationExist = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
        },
        select: {
            id: true,
            status: true,
        },
    });

    if (!isOrganizationExist) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }
    if (isOrganizationExist.status === payload.status) {
        throw new AppError(
            httpStatus.CONFLICT,
            "Organization has already with this status."
        );
    }

    const updatedOrganization = await prisma.organization.update({
        where: {
            id: organizationId,
        },
        data: {
            status: payload.status,
        },
    });

    return updatedOrganization;
};

// delete organization
const deleteOrganization = async (organizationId: string) => {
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

    await prisma.organization.update({
        where: {
            id: organizationId,
        },
        data: {
            deletedAt: new Date(),
        },
    });

    return {
        ...organization,
        deletedAt: new Date(),
    };
};

const reviewOrganizationRequest = async (
    requestId: string,
    payload: IAcceptOrganization,
    user: RequestWithUser
) => {
    const result = await prisma.$transaction(async (tx) => {

        // Find organization request
        const request = await tx.organizationRequest.findUnique({
            where: {
                id: requestId,
            },
        });

        if (!request) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Organization request not found."
            );
        }

        if (request.status !== OrganizationRequestStatus.PENDING) {
            throw new AppError(
                httpStatus.BAD_REQUEST,
                "This request has already been processed."
            );
        }

        if (
            payload.action === "REJECTED" &&
            !payload.rejectionReason?.trim()
        ) {
            throw new AppError(
                httpStatus.BAD_REQUEST,
                "Rejection reason is required."
            );
        }

        // Find applicant information
        const applicant = await tx.user.findUnique({
            where: {
                id: request.applicantId,
            },
            select: {
                id: true,
                name: true,
                email: true,
            },
        });

        if (!applicant) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Applicant not found."
            );
        }

        // APPROVED
        if (payload.action === "APPROVED") {

            const organization = await tx.organization.create({
                data: {
                    name: request.name,
                    slug: request.slug,
                    description: request.description,
                    logoPublicId: request.logoPublicId,
                    logoUrl: request.logoUrl,
                    createdBy: request.applicantId,
                    reviewedBy: user.userId,
                },
            });

            await tx.organizationMember.create({
                data: {
                    organizationId: organization.id,
                    userId: request.applicantId,
                    organizationRole:
                        OrganizationMemberRole.ORGANIZATION_OWNER,
                },
            });

            await tx.organizationRequest.delete({
                where: {
                    id: requestId,
                },
            });

            await tx.user.update({
                where: {
                    id: request.applicantId,
                },
                data: {
                    role: Role.ORGANIZATION_OWNER,
                },
            });

            return {
                action: "APPROVED" as const,
                applicant,
                organization,
            };
        }

        // REJECTED
        await tx.organizationRequest.delete({
            where: {
                id: requestId,
            },
        });

        return {
            action: "REJECTED" as const,
            applicant,
            organizationName: request.name,
            rejectionReason: payload.rejectionReason!.trim(),
        };
    });

    // Send email after transaction commits
    try {
        if (result.action === "APPROVED") {

            await EmailService.sendEmail({
                // to: result.applicant.email,
                to: "yasirarafatalif1@gmail.com",
                subject: "Organization Request Approved | TeamOrbit",
                templateName: "organization-request-approved",
                templateData: {
                    name: result.applicant.name,
                    email: result.applicant.email,
                    organizationName: result.organization.name,
                    year: new Date().getFullYear(),
                    loginUrl: `${config.frontend_url}/login`,
                },
            });

        } else {

            await EmailService.sendEmail({
                // to: result.applicant.email,
                to: "yasirarafatalif1@gmail.com",
                subject: "Organization Request Update | TeamOrbit",
                templateName: "organization-request-rejected",
                templateData: {
                    name: result.applicant.name,
                    email: result.applicant.email,
                    organizationName: result.organizationName,
                    rejectionReason: result.rejectionReason,
                    year: new Date().getFullYear(),
                },
            });

        }
    } catch (error) {
        console.error(
            "Organization request email failed:",
            error
        );
    }

    return result;
};

// super_admin get all requested organizations with filters
const getAllOrganizationRequests = async (
    query: IOrganizationRequestQuery
) => {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const searchTerm = query.searchTerm?.trim();

    const whereConditions: Prisma.OrganizationRequestWhereInput = {
        ...(query.status && {
            status: query.status,
        }),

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
                {
                    applicantByUser: {
                        name: {
                            contains: searchTerm,
                            mode: "insensitive",
                        },
                    },
                },
                {
                    applicantByUser: {
                        email: {
                            contains: searchTerm,
                            mode: "insensitive",
                        },
                    },
                },
                {
                    applicantId: {
                        contains: searchTerm,
                        mode: "insensitive",
                    },
                },
            ],
        }),
    };

    const [requests, total] = await prisma.$transaction([
        prisma.organizationRequest.findMany({
            where: whereConditions,
            skip,
            take: limit,
            orderBy: {
                createdAt: "desc",
            },
            include: {
                applicantByUser: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        imageUrl: true,
                    },
                },
            },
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
            totalPage: Math.ceil(total / limit),
        },
        data: requests,
    };
};


// get single organization member

const getOrganizationMembers = async (
    organizationId: string,
    query: IOrganizationQuery
) => {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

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

    const [members, total] = await prisma.$transaction([
        prisma.organizationMember.findMany({
            where: {
                organizationId,
            },

            skip,
            take: limit,

            orderBy: {
                joinedAt: "asc",
            },

            select: {
                id: true,
                organizationRole: true,
                joinedAt: true,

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
            where: {
                organizationId,
            },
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


export const Super_Admin_Services = {
    getAllOrganizationRequests,
    reviewOrganizationRequest,
    getAllOrganizations,
    getSingleOrganization,
    updateOrganizationStatus,
    deleteOrganization,
    getOrganizationMembers,
}