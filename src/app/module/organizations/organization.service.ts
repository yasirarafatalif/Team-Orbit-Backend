import httpStatus from 'http-status';
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import { IAcceptOrganization, ICreateOrganization, IOrganizationRequestQuery, IQuery } from "./organization.interface"
import { RequestWithUser } from '../../middleware/checkAuth';
import { OrganizationMemberRole, OrganizationRequestStatus, Role } from '../../../generated/prisma/enums';
import { UploadApiResponse } from 'cloudinary';
import { cloudinary } from '../../lib/cloudinary';
import { Prisma } from '../../../generated/prisma/client';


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




export const OrganizationServices = {
    applyForOrganization,
    createOrganization,
    getMyOrganizations,
    getSingleOrganization,
    getAllOrganizationRequests,
    reviewOrganizationRequest

}