import httpStatus from 'http-status';
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import { IAcceptOrganization, ICreateOrganization, ICreateOrganizationInvitation, IOrganizationMemberQuery, IOrganizationRequestQuery, IQuery,  IUpdateOrganizationMemberStatus } from "./organization.interface"
import { RequestWithUser } from '../../middleware/checkAuth';
import { OrganizationInvitationStatus, OrganizationMemberRole, OrganizationMemberStatus, OrganizationRequestStatus, OrganizationStatus, Role } from '../../../generated/prisma/enums';
import { UploadApiResponse } from 'cloudinary';
import { cloudinary } from '../../lib/cloudinary';
import { Prisma } from '../../../generated/prisma/client';
import { createHash, randomBytes } from 'node:crypto';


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
    }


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
            slug,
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
                slug,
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
        //  Create organization request
        const result = await prisma.organizationRequest.create({
            data: {
                name,
                slug,
                description: description as string,

                applicantId: isUserExist.id,

                logoPublicId: cloudinaryResult.public_id,
                logoUrl: cloudinaryResult.secure_url,

                status: OrganizationRequestStatus.PENDING,
            },
        });

        return result;

    } catch (error: any) {
        // Delete uploaded image if database operation fails
        await cloudinary.uploader.destroy(
            cloudinaryResult.public_id
        );

        throw new AppError(httpStatus.BAD_REQUEST, error.message as string);
    }


};

const reviewOrganizationRequest = async (
    requestId: string,
    payload: IAcceptOrganization,
    user: RequestWithUser
) => {
    const result = await prisma.$transaction(async (tx) => {

        // Find request with applicant information
        const request = await tx.organizationRequest.findUnique({
            where: {
                id: requestId,
            }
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

        // Claim request to prevent concurrent review
        const updatedRequest = await tx.organizationRequest.updateMany({
            where: {
                id: requestId,
                status: OrganizationRequestStatus.PENDING,
            },
            data: {
                status:
                    payload.action === "APPROVED"
                        ? OrganizationRequestStatus.APPROVED
                        : OrganizationRequestStatus.REJECTED,
                reviewedBy: user.userId,
                reviewedAt: new Date(),
                rejectionReason:
                    payload.action === OrganizationRequestStatus.REJECTED
                        ? payload.rejectionReason
                        : null,
            },
        });

        if (updatedRequest.count !== 1) {
            throw new AppError(
                httpStatus.CONFLICT,
                "This request has already been processed."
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
                    organizationRole: OrganizationMemberRole.ORGANIZATION_OWNER,
                },
            });

            await tx.organizationRequest.delete({
                where: {
                    id: requestId,
                }
            });

            return {
                action: "APPROVED",
                applicant: request.applicantId,
                organization,
            };
        }

        // REJECTED
        if (payload.action === "REJECTED") {

            await tx.organizationRequest.delete({
                where: {
                    id: requestId,
                },
            });

            return {
                action: "REJECTED",
                applicant: request.applicantId,
                rejectionReason: payload.rejectionReason!,
            };
        }
    });

    // Email will be sent here, after transaction commits
    // if (payload.action === "REJECTED") {
    //     // TODO: Send rejection email to result.applicant.email
    //     console.log("Email send.")
    // }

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

// update single organizations member status and role
const updateOrganizationMemberStatus = async (
    organizationId: string,
    memberId: string,
    payload: IUpdateOrganizationMemberStatus,
    user: RequestWithUser
) => {

    return await prisma.$transaction(async (tx) => {

        // Check organization
        const organization = await tx.organization.findFirst({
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
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Organization not found or inactive."
            );
        }

        //  Find target member
        const targetMember = await tx.organizationMember.findFirst({
            where: {
                id: memberId,
                organizationId,
            },
            select: {
                id: true,
                userId: true,
                organizationRole: true,
                status: true,
            },
        });

        if (!targetMember) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Organization member not found."
            );
        }
        // if (targetMember.status !== OrganizationMemberStatus.ACTIVE) {
        //     throw new AppError(
        //         httpStatus.NOT_FOUND,
        //         "Organization member is suspended."
        //     );
        // }

        //  Prevent self-update
        if (targetMember.userId === user.userId) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You cannot update your own membership."
            );
        }

        //  Check Super Admin
        const isSuperAdmin = user.role === Role.SUPER_ADMIN;

        if (!isSuperAdmin) {
            const requesterMembership =
                await tx.organizationMember.findUnique({
                    where: {
                        organizationId_userId: {
                            organizationId,
                            userId: user.userId,
                        },
                    },
                    select: {
                        organizationRole: true,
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

            const requesterRole = requesterMembership.organizationRole;

            //  Owner/Admin permission
            if (
                requesterRole !== OrganizationMemberRole.ORGANIZATION_OWNER &&
                requesterRole !== OrganizationMemberRole.ORGANIZATION_ADMIN
            ) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You are not allowed to update organization members."
                );
            }

            //  Admin cannot update Owner/Admin
            if (
                requesterRole === OrganizationMemberRole.ORGANIZATION_ADMIN &&
                (
                    targetMember.organizationRole ===
                    OrganizationMemberRole.ORGANIZATION_OWNER ||
                    targetMember.organizationRole ===
                    OrganizationMemberRole.ORGANIZATION_ADMIN
                )
            ) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "Organization admin can only update manager or member."
                );
            }
        }

        // Prevent assigning Owner through this API
        if (
            (payload.organizationRole as OrganizationMemberRole) ===
            OrganizationMemberRole.ORGANIZATION_OWNER
        ) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Owner role cannot be assigned through this API."
            );
        }


        //  Update membership
        const updatedMember = await tx.organizationMember.update({
            where: {
                id: targetMember.id,
            },
            data: {
                status: payload.status ?? targetMember.status,
                organizationRole: (payload.organizationRole as OrganizationMemberRole) ?? targetMember.organizationRole,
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

        return updatedMember;

    })




};



export const OrganizationServices = {
    applyForOrganization,
    createOrganization,
    getMyOrganizations,
    getSingleOrganization,
    getOrganizationInvitations,
    getAllOrganizationRequests,
    reviewOrganizationRequest,
    getSingleOrganizationInvitation,
    updateOrganizationMemberStatus,
    getOrganizationMembers,
    getSingleOrganizationMember

}