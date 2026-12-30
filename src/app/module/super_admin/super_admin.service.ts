import httpStatus from 'http-status';
import { OrganizationMemberRole, OrganizationRequestStatus, OrganizationStatus, PaymentStatus, Prisma, RefundStatus, Role, SubscriptionStatus, UserStatus } from "../../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { RequestWithUser } from "../../middleware/checkAuth";
import { AppError } from "../../utils/AppError";
import { IAcceptOrganization, IGetAllAuditQuery, IGetAllPaymentsQuery, IGetAllRefundsQuery, IGetAllSubscriptionsQuery, IGetUserOrganizationsQuery, IGetUserPaymentsQuery, IGetUserSubscriptionsQuery, IOrganizationQuery, IOrganizationRequestQuery, IUpdateOrganizationStatus } from "./super_admin.interface";
import { EmailService } from '../../utils/email.service';
import config from '../../config';
import { IQuery } from '../../interface';
import { AuditLogService } from '../audit-log/audit-log.service';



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
    payload: IUpdateOrganizationStatus,
    admin: RequestWithUser
) => {
    const isOrganizationExist = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
        },
        select: {
            id: true,
            name: true,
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

    const previousStatus = isOrganizationExist.status;

    const updatedOrganization = await prisma.$transaction(async (tx) => {
        const organization = await tx.organization.update({
            where: {
                id: organizationId,
            },
            data: {
                status: payload.status,
            },
        });

        await AuditLogService.createAuditLog(
            {
                actorId: admin.userId,
                action: "ORGANIZATION_STATUS_UPDATED",
                entity: "ORGANIZATION",
                entityId: organizationId,
                description: `Organization ${isOrganizationExist.name} status changed from ${previousStatus} to ${payload.status}.`,
                metadata: {
                    previousStatus,
                    newStatus: payload.status,
                },
            },
            tx
        );

        return organization;
    });

    return updatedOrganization;
};

// delete organization
const deleteOrganization = async (
    organizationId: string,
    admin: RequestWithUser
) => {
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
        },
        select: {
            id: true,
            name: true,
            slug: true,
            status: true,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }

    const deletedAt = new Date();

    const result = await prisma.$transaction(async (tx) => {
        await tx.organization.update({
            where: {
                id: organizationId,
            },
            data: {
                deletedAt,
            },
        });

        await AuditLogService.createAuditLog(
            {
                actorId: admin.userId,
                action: "ORGANIZATION_DELETED",
                entity: "ORGANIZATION",
                entityId: organizationId,
                description: `Organization ${organization.name} (${organization.slug}) was deleted by Super Admin.`,
                metadata: {
                    previousStatus: organization.status,
                    deletedAt: deletedAt.toISOString(),
                },
            },
            tx
        );

        return {
            ...organization,
            deletedAt,
        };
    });

    return result;
};


// Review Organization
const reviewOrganizationRequest = async (
    requestId: string,
    payload: IAcceptOrganization,
    user: RequestWithUser
) => {
    const result = await prisma.$transaction(async (tx) => {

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

            await AuditLogService.createAuditLog(
                {
                    actorId: user.userId,
                    action: "ORGANIZATION_REQUEST_APPROVED",
                    entity: "ORGANIZATION_REQUEST",
                    entityId: requestId,
                    description: `Organization request approved for ${organization.name}.`,
                    metadata: {
                        applicantId: applicant.id,
                        applicantEmail: applicant.email,
                        organizationId: organization.id,
                        organizationName: organization.name,
                        previousUserRole: Role.GUEST,
                        newUserRole: Role.ORGANIZATION_OWNER,
                    },
                },
                tx
            );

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

        await AuditLogService.createAuditLog(
            {
                actorId: user.userId,
                action: "ORGANIZATION_REQUEST_REJECTED",
                entity: "ORGANIZATION_REQUEST",
                entityId: requestId,
                description: `Organization request rejected for ${request.name}.`,
                metadata: {
                    applicantId: applicant.id,
                    applicantEmail: applicant.email,
                    organizationName: request.name,
                    rejectionReason: payload.rejectionReason!.trim(),
                },
            },
            tx
        );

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


// dashboard overview
const getDashboardOverview = async () => {
    const now = new Date();

    // Last 12 months
    const startDate = new Date(
        Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth() - 11,
            1
        )
    );

    const [
        totalUsers,
        activeUsers,
        blockedUsers,
        deletedUsers,

        totalOrganizations,
        activeOrganizations,
        suspendedOrganizations,
        archivedOrganizations,

        totalSubscriptions,
        activeSubscriptions,
        expiredSubscriptions,
        cancelledSubscriptions,
        pendingSubscriptions,
        pastDueSubscriptions,

        totalPayments,
        pendingPayments,
        processingPayments,
        successfulPayments,
        failedPayments,
        cancelledPayments,
        expiredPayments,

        revenueByCurrency,
        monthlyPayments,
    ] = await Promise.all([
        // Users
        prisma.user.count({
            where: {
                isDeleted: false,
                status: { not: UserStatus.DELETED },
            },
        }),
        prisma.user.count({
            where: {
                isDeleted: false,
                status: UserStatus.ACTIVE,
            },
        }),
        prisma.user.count({
            where: {
                isDeleted: false,
                status: UserStatus.BLOCKED,
            },
        }),
        prisma.user.count({
            where: {
                OR: [
                    { isDeleted: true },
                    { status: UserStatus.DELETED },
                ],
            },
        }),

        // Organizations
        prisma.organization.count({
            where: { deletedAt: null },
        }),
        prisma.organization.count({
            where: {
                deletedAt: null,
                status: OrganizationStatus.ACTIVE,
            },
        }),
        prisma.organization.count({
            where: {
                deletedAt: null,
                status: OrganizationStatus.SUSPENDED,
            },
        }),
        prisma.organization.count({
            where: {
                deletedAt: null,
                status: OrganizationStatus.ARCHIVED,
            },
        }),

        // Subscriptions
        prisma.subscription.count(),
        prisma.subscription.count({
            where: { status: SubscriptionStatus.ACTIVE },
        }),
        prisma.subscription.count({
            where: { status: SubscriptionStatus.EXPIRED },
        }),
        prisma.subscription.count({
            where: { status: SubscriptionStatus.CANCELLED },
        }),
        prisma.subscription.count({
            where: { status: SubscriptionStatus.PENDING },
        }),
        prisma.subscription.count({
            where: { status: SubscriptionStatus.PAST_DUE },
        }),

        // Payments
        prisma.payment.count(),
        prisma.payment.count({
            where: { status: PaymentStatus.PENDING },
        }),
        prisma.payment.count({
            where: { status: PaymentStatus.PROCESSING },
        }),
        prisma.payment.count({
            where: { status: PaymentStatus.SUCCESS },
        }),
        prisma.payment.count({
            where: { status: PaymentStatus.FAILED },
        }),
        prisma.payment.count({
            where: { status: PaymentStatus.CANCELLED },
        }),
        prisma.payment.count({
            where: { status: PaymentStatus.EXPIRED },
        }),

        // Total revenue grouped by currency
        prisma.payment.groupBy({
            by: ["currency"],
            where: {
                status: PaymentStatus.SUCCESS,
            },
            _sum: {
                amount: true,
            },
            _count: {
                _all: true,
            },
        }),

        // Successful payments of last 12 months
        prisma.payment.findMany({
            where: {
                status: PaymentStatus.SUCCESS,
                paidAt: {
                    gte: startDate,
                    not: null,
                },
            },
            select: {
                amount: true,
                currency: true,
                paidAt: true,
            },
            orderBy: {
                paidAt: "asc",
            },
        }),
    ]);

    // Monthly revenue grouped by currency
    const monthlyRevenueMap = new Map<
        string,
        {
            month: string;
            revenue: Record<string, number>;
        }
    >();

    // Initialize last 12 months
    for (let i = 0; i < 12; i++) {
        const date = new Date(
            Date.UTC(
                startDate.getUTCFullYear(),
                startDate.getUTCMonth() + i,
                1
            )
        );

        const month = date.toISOString().slice(0, 7);

        monthlyRevenueMap.set(month, {
            month,
            revenue: {},
        });
    }

    // Calculate monthly revenue
    for (const payment of monthlyPayments) {
        if (!payment.paidAt) continue;

        const month = payment.paidAt
            .toISOString()
            .slice(0, 7);

        const monthData = monthlyRevenueMap.get(month);

        if (!monthData) continue;

        const currentAmount =
            monthData.revenue[payment.currency] || 0;

        monthData.revenue[payment.currency] =
            currentAmount + Number(payment.amount);
    }

    const totalRevenue = revenueByCurrency.map((item) => ({
        currency: item.currency,
        amount: Number(item._sum.amount || 0),
        successfulPayments: item._count._all,
    }));

    return {
        users: {
            total: totalUsers,
            active: activeUsers,
            blocked: blockedUsers,
            deleted: deletedUsers,
        },

        organizations: {
            total: totalOrganizations,
            active: activeOrganizations,
            suspended: suspendedOrganizations,
            archived: archivedOrganizations,
        },

        subscriptions: {
            total: totalSubscriptions,
            active: activeSubscriptions,
            expired: expiredSubscriptions,
            cancelled: cancelledSubscriptions,
            pending: pendingSubscriptions,
            pastDue: pastDueSubscriptions,
        },

        payments: {
            total: totalPayments,
            pending: pendingPayments,
            processing: processingPayments,
            successful: successfulPayments,
            failed: failedPayments,
            cancelled: cancelledPayments,
            expired: expiredPayments,
        },

        revenue: {
            total: totalRevenue,
            monthly: Array.from(monthlyRevenueMap.values()),
        },
    };
};


// super_admin can get all user with filters
const getAllUsers = async (query: IQuery) => {

    const limit = query.limit ? Number(query.limit) : 10;
    const page = query.page ? Number(query.page) : 1;
    const skip = (page - 1) * limit;

    const sortBy = query.sortBy ? query.sortBy : "createdAt";
    const sortOrder = query.sortOrder ? query.sortOrder : "desc";

    const andConditions: Prisma.UserWhereInput[] = [
        {
            isDeleted: false,
            status: {
                not: UserStatus.DELETED,
            },
        },
    ];

    if (query.search) {
        andConditions.push({
            OR: [
                {
                    name: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    email: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    contactNumber: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
            ],
        });
    }

    if (query.role) {
        andConditions.push({
            role: query.role as Role,
        });
    }

    if (query.status) {
        andConditions.push({
            status: query.status as UserStatus,
        });
    }

    const users = await prisma.user.findMany({
        where: {
            AND: andConditions,
        },
        take: limit,
        skip,
        orderBy: {
            [sortBy]: sortOrder,
        },
        omit: {
            password: true,
        },
    });

    const total = await prisma.user.count({
        where: {
            AND: andConditions,
        },
    });

    return {
        data: users,
        meta: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
};

// get single user
const getSingleUser = async (userId: string) => {
    const user = await prisma.user.findFirst({
        where: {
            id: userId,
            isDeleted: false,
            status: {
                not: UserStatus.DELETED,
            },
        },
        omit: {
            password: true,
        },
        include: {
            organizationMember: {
                select: {
                    id: true,
                    organizationRole: true,
                    joinedAt: true,
                    organization: {
                        select: {
                            id: true,
                            name: true,
                            slug: true,
                            status: true,
                        },
                    },
                },
                orderBy: {
                    joinedAt: "desc",
                },
            },
            _count: {
                select: {
                    payments: true,
                    subscriptionsCreated: true,
                    teamsMembers: true,
                    createdProjects: true,
                    tasks: true,
                },
            },
        },
    });

    if (!user) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User not found"
        );
    }

    return user;
};

// update users status
const updateUserStatus = async (
    userId: string,
    status: UserStatus,
    admin: RequestWithUser
) => {
    if (
        status !== UserStatus.ACTIVE &&
        status !== UserStatus.BLOCKED
    ) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Invalid user status."
        );
    }

    const isUserExist = await prisma.user.findUnique({
        where: {
            id: userId,
        },
    });

    if (
        !isUserExist ||
        isUserExist.isDeleted ||
        isUserExist.status === UserStatus.DELETED
    ) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User not found."
        );
    }

    if (isUserExist.role === Role.SUPER_ADMIN) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Super Admin status cannot be changed."
        );
    }

    if (isUserExist.status === status) {
        throw new AppError(
            httpStatus.CONFLICT,
            `User is already ${status.toLowerCase()}.`
        );
    }

    const previousStatus = isUserExist.status;

    const result = await prisma.$transaction(async (tx) => {
        const updatedUser = await tx.user.update({
            where: {
                id: userId,
            },
            data: {
                status,
            },
            omit: {
                password: true,
            },
        });

        // await tx.auditLog.create({
        //     data: {
        //         actorId: admin.userId,
        //         action: `USER_${status}`,
        //         entity: "USER",
        //         entityId: userId,
        //         description: `User status changed from ${previousStatus} to ${status}.`,
        //         metadata: {
        //             previousStatus,
        //             newStatus: status,
        //         },
        //     },
        // });
        await AuditLogService.createAuditLog(
            {
                actorId: admin.userId,
                action: `USER_${status}`,
                entity: "USER",
                entityId: userId,
                description: `User status changed from ${previousStatus} to ${status}.`,
                metadata: {
                    previousStatus,
                    newStatus: status,
                },
            },
            tx
        );

        return updatedUser;
    });

    return result;
};

// update role 
const updateUserRole = async (
    userId: string,
    role: Role,
    admin: RequestWithUser
) => {
    if (!userId) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "User ID is required."
        );
    }

    if (role === Role.SUPER_ADMIN) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Cannot assign Super Admin role."
        );
    }

    const isUserExist = await prisma.user.findUnique({
        where: {
            id: userId,
        },
    });

    if (
        !isUserExist ||
        isUserExist.isDeleted ||
        isUserExist.status === UserStatus.DELETED
    ) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User not found."
        );
    }

    if (isUserExist.role === Role.SUPER_ADMIN) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Super Admin role cannot be changed."
        );
    }

    if (isUserExist.role === role) {
        throw new AppError(
            httpStatus.CONFLICT,
            `User already has ${role} role.`
        );
    }

    const previousRole = isUserExist.role;

    const result = await prisma.$transaction(async (tx) => {
        const updatedUser = await tx.user.update({
            where: {
                id: userId,
            },
            data: {
                role,
            },
            omit: {
                password: true,
            },
        });

        await AuditLogService.createAuditLog(
            {
                actorId: admin.userId,
                action: "USER_ROLE_UPDATED",
                entity: "USER",
                entityId: userId,
                description: `User role changed from ${previousRole} to ${role}.`,
                metadata: {
                    previousRole,
                    newRole: role,
                },
            },
            tx
        );

        return updatedUser;
    });

    return result;
};

// user delete
const deleteUser = async (
    userId: string,
    admin: RequestWithUser
) => {
    const user = await prisma.user.findUnique({
        where: {
            id: userId,
        },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isDeleted: true,
            status: true,
        },
    });

    if (
        !user ||
        user.isDeleted ||
        user.status === UserStatus.DELETED
    ) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User not found."
        );
    }

    if (user.role === Role.SUPER_ADMIN) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Super Admin cannot be deleted."
        );
    }

    const result = await prisma.$transaction(async (tx) => {
        const deletedUser = await tx.user.update({
            where: {
                id: userId,
            },
            data: {
                isDeleted: true,
                status: UserStatus.DELETED,
                deletedAt: new Date(),
            },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                status: true,
                isDeleted: true,
                deletedAt: true,
            },
        });

        await AuditLogService.createAuditLog(
            {
                actorId: admin.userId,
                action: "USER_DELETED",
                entity: "USER",
                entityId: userId,
                description: `User ${user.name} (${user.email}) was deleted by Super Admin.`,
                metadata: {
                    previousStatus: user.status,
                    previousRole: user.role,
                    isDeleted: true,
                },
            },
            tx
        );

        return deletedUser;
    });

    return result;
};


const getUserOrganizations = async (
    userId: string,
    query: IGetUserOrganizationsQuery
) => {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const user = await prisma.user.findFirst({
        where: {
            id: userId,
            isDeleted: false,
            status: {
                not: UserStatus.DELETED,
            },
        },
        select: {
            id: true,
            name: true,
            email: true,
        },
    });

    if (!user) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User not found."
        );
    }

    const whereConditions: Prisma.OrganizationMemberWhereInput = {
        userId,
        organization: {
            deletedAt: null,
        },
    };

    const [organizations, total] = await prisma.$transaction([
        prisma.organizationMember.findMany({
            where: whereConditions,
            skip,
            take: limit,
            orderBy: {
                joinedAt: "desc",
            },
            select: {
                id: true,
                organizationRole: true,
                joinedAt: true,
                organization: {
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                        description: true,
                        logoUrl: true,
                        status: true,
                        createdAt: true,
                        _count: {
                            select: {
                                members: true,
                                teams: true,
                                projects: true,
                            },
                        },
                    },
                },
            },
        }),

        prisma.organizationMember.count({
            where: whereConditions,
        }),
    ]);

    return {
        user,
        meta: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
        data: organizations,
    };
};

const getUserPayments = async (
    userId: string,
    query: IGetUserPaymentsQuery
) => {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const user = await prisma.user.findFirst({
        where: {
            id: userId,
            isDeleted: false,
            status: { not: UserStatus.DELETED },
        },
        select: {
            id: true,
            name: true,
            email: true,
        },
    });

    if (!user) {
        throw new AppError(httpStatus.NOT_FOUND, "User not found.");
    }

    const whereConditions: Prisma.PaymentWhereInput = {
        paidById: userId,
    };

    const [payments, total] = await prisma.$transaction([
        prisma.payment.findMany({
            where: whereConditions,
            skip,
            take: limit,
            orderBy: {
                createdAt: "desc",
            },
            select: {
                id: true,
                amount: true,
                currency: true,
                status: true,
                gateway: true,
                transactionId: true,
                gatewayTransactionId: true,
                paidAt: true,
                failedAt: true,
                refundedAt: true,
                createdAt: true,
                expiresAt: true,

                subscription: {
                    select: {
                        id: true,
                        status: true,
                        startDate: true,
                        endDate: true,
                        plan: {
                            select: {
                                id: true,
                                name: true,
                                price: true,
                                currency: true,
                                billingCycle: true,
                            },
                        },
                    },
                },
            },
        }),

        prisma.payment.count({
            where: whereConditions,
        }),
    ]);

    return {
        user,
        meta: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
        data: payments,
    };
};

const getUserSubscriptions = async (
    userId: string,
    query: IGetUserSubscriptionsQuery
) => {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const user = await prisma.user.findFirst({
        where: {
            id: userId,
            isDeleted: false,
            status: {
                not: UserStatus.DELETED,
            },
        },
        select: {
            id: true,
            name: true,
            email: true,
        },
    });

    if (!user) {
        throw new AppError(httpStatus.NOT_FOUND, "User not found.");
    }

    const whereConditions: Prisma.SubscriptionWhereInput = {
        createdById: userId,
    };

    const [subscriptions, total] = await prisma.$transaction([
        prisma.subscription.findMany({
            where: whereConditions,
            skip,
            take: limit,
            orderBy: {
                createdAt: "desc",
            },
            select: {
                id: true,
                organizationId: true,
                status: true,
                startDate: true,
                endDate: true,
                cancelAtPeriodEnd: true,
                createdAt: true,
                updatedAt: true,

                plan: {
                    select: {
                        id: true,
                        name: true,
                        price: true,
                        currency: true,
                        billingCycle: true,
                        maxMembers: true,
                        maxTeams: true,
                        maxProjects: true,
                    },
                },

                _count: {
                    select: {
                        payments: true,
                    },
                },
            },
        }),

        prisma.subscription.count({
            where: whereConditions,
        }),
    ]);

    return {
        user,
        meta: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
        data: subscriptions,
    };
};

const getAllSubscriptions = async (
    query: IGetAllSubscriptionsQuery
) => {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const sortBy = query.sortBy || "createdAt";
    const sortOrder = query.sortOrder === "asc" ? "asc" : "desc";

    const whereConditions: Prisma.SubscriptionWhereInput = {
        ...(query.status && {
            status: query.status as SubscriptionStatus,
        }),
        ...(query.search && {
            OR: [
                {
                    id: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    organizationId: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    createdBy: {
                        name: {
                            contains: query.search,
                            mode: "insensitive",
                        },
                    },
                },
                {
                    createdBy: {
                        email: {
                            contains: query.search,
                            mode: "insensitive",
                        },
                    },
                },
                {
                    plan: {
                        name: {
                            contains: query.search,
                            mode: "insensitive",
                        },
                    },
                },
            ],
        }),
    };

    const [subscriptions, total] = await prisma.$transaction([
        prisma.subscription.findMany({
            where: whereConditions,
            skip,
            take: limit,
            orderBy: {
                [sortBy]: sortOrder,
            },
            select: {
                id: true,
                organizationId: true,
                status: true,
                startDate: true,
                endDate: true,
                cancelAtPeriodEnd: true,
                createdAt: true,
                updatedAt: true,

                createdBy: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },

                plan: {
                    select: {
                        id: true,
                        name: true,
                        price: true,
                        currency: true,
                        billingCycle: true,
                        maxMembers: true,
                        maxTeams: true,
                        maxProjects: true,
                    },
                },

                _count: {
                    select: {
                        payments: true,
                    },
                },
            },
        }),

        prisma.subscription.count({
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
        data: subscriptions,
    };
};

const getSingleSubscription = async (subscriptionId: string) => {
    const subscription = await prisma.subscription.findUnique({
        where: {
            id: subscriptionId,
        },
        select: {
            id: true,
            organizationId: true,
            status: true,
            startDate: true,
            endDate: true,
            cancelAtPeriodEnd: true,
            createdAt: true,
            updatedAt: true,

            createdBy: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    imageUrl: true,
                },
            },

            plan: {
                select: {
                    id: true,
                    name: true,
                    price: true,
                    currency: true,
                    billingCycle: true,
                    maxMembers: true,
                    maxTeams: true,
                    maxProjects: true,
                    features: true,
                },
            },

            payments: {
                orderBy: {
                    createdAt: "desc",
                },
                select: {
                    id: true,
                    amount: true,
                    currency: true,
                    status: true,
                    gateway: true,
                    transactionId: true,
                    gatewayTransactionId: true,
                    paidAt: true,
                    failedAt: true,
                    refundedAt: true,
                    createdAt: true,
                    expiresAt: true,
                },
            },
        },
    });

    if (!subscription) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Subscription not found."
        );
    }

    return subscription;
};

const getAllPayments = async (query: IGetAllPaymentsQuery) => {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const sortBy = query.sortBy || "createdAt";
    const sortOrder = query.sortOrder === "asc" ? "asc" : "desc";

    const whereConditions: Prisma.PaymentWhereInput = {
        ...(query.status && {
            status: query.status as PaymentStatus,
        }),

        ...(query.search && {
            OR: [
                {
                    transactionId: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    gatewayTransactionId: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    subscriptionId: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    paidBy: {
                        name: {
                            contains: query.search,
                            mode: "insensitive",
                        },
                    },
                },
                {
                    paidBy: {
                        email: {
                            contains: query.search,
                            mode: "insensitive",
                        },
                    },
                },
            ],
        }),
    };

    const [payments, total] = await prisma.$transaction([
        prisma.payment.findMany({
            where: whereConditions,
            skip,
            take: limit,
            orderBy: {
                [sortBy]: sortOrder,
            },
            select: {
                id: true,
                amount: true,
                currency: true,
                status: true,
                gateway: true,
                transactionId: true,
                gatewayTransactionId: true,
                paidAt: true,
                failedAt: true,
                refundedAt: true,
                createdAt: true,
                expiresAt: true,

                paidBy: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },

                subscription: {
                    select: {
                        id: true,
                        organizationId: true,
                        status: true,
                        plan: {
                            select: {
                                id: true,
                                name: true,
                                billingCycle: true,
                            },
                        },
                    },
                },
            },
        }),

        prisma.payment.count({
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
        data: payments,
    };
};

const getSinglePayment = async (paymentId: string) => {
    const payment = await prisma.payment.findUnique({
        where: {
            id: paymentId,
        },
        select: {
            id: true,
            amount: true,
            currency: true,
            status: true,
            gateway: true,
            transactionId: true,
            gatewayTransactionId: true,
            paymentUrl: true,
            paidAt: true,
            failedAt: true,
            refundedAt: true,
            createdAt: true,
            updatedAt: true,
            expiresAt: true,

            paidBy: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    imageUrl: true,
                    contactNumber: true,
                },
            },

            subscription: {
                select: {
                    id: true,
                    organizationId: true,
                    status: true,
                    startDate: true,
                    endDate: true,
                    cancelAtPeriodEnd: true,

                    plan: {
                        select: {
                            id: true,
                            name: true,
                            price: true,
                            currency: true,
                            billingCycle: true,
                        },
                    },
                },
            },

            logs: {
                orderBy: {
                    createdAt: "desc",
                },
            },

            invoice: {
                select: {
                    id: true,
                    invoiceNumber: true,
                    createdAt: true,
                },
            },

            refunds: {
                orderBy: {
                    createdAt: "desc",
                },
            },
        },
    });

    if (!payment) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Payment not found."
        );
    }

    return payment;
};


const getAllRefunds = async (query: IGetAllRefundsQuery) => {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const sortBy = query.sortBy || "createdAt";
    const sortOrder = query.sortOrder === "asc" ? "asc" : "desc";

    const whereConditions: Prisma.RefundWhereInput = {
        ...(query.status && {
            status: query.status as RefundStatus,
        }),

        ...(query.search && {
            OR: [
                {
                    refundTrxId: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    gatewayRefundId: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    paymentId: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    requestedBy: {
                        name: {
                            contains: query.search,
                            mode: "insensitive",
                        },
                    },
                },
                {
                    requestedBy: {
                        email: {
                            contains: query.search,
                            mode: "insensitive",
                        },
                    },
                },
            ],
        }),
    };

    const [refunds, total] = await prisma.$transaction([
        prisma.refund.findMany({
            where: whereConditions,
            skip,
            take: limit,
            orderBy: {
                [sortBy]: sortOrder,
            },
            select: {
                id: true,
                amount: true,
                reason: true,
                status: true,
                refundTrxId: true,
                gatewayRefundId: true,
                failureReason: true,
                processedAt: true,
                createdAt: true,
                updatedAt: true,

                requestedBy: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },

                payment: {
                    select: {
                        id: true,
                        amount: true,
                        currency: true,
                        status: true,
                        gateway: true,
                        transactionId: true,
                        gatewayTransactionId: true,
                        paidAt: true,
                    },
                },
            },
        }),

        prisma.refund.count({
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
        data: refunds,
    };
};


const getSingleRefund = async (refundId: string) => {
    if (!refundId) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Refund ID is required."
        );
    }

    const refund = await prisma.refund.findUnique({
        where: {
            id: refundId,
        },
        select: {
            id: true,
            paymentId: true,
            amount: true,
            reason: true,
            status: true,
            refundTrxId: true,
            gatewayRefundId: true,
            failureReason: true,
            processedAt: true,
            createdAt: true,
            updatedAt: true,

            requestedBy: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    imageUrl: true,
                },
            },

            payment: {
                select: {
                    id: true,
                    amount: true,
                    currency: true,
                    status: true,
                    gateway: true,
                    transactionId: true,
                    gatewayTransactionId: true,
                    paidAt: true,
                    refundedAt: true,

                    subscription: {
                        select: {
                            id: true,
                            organizationId: true,
                            status: true,
                            plan: {
                                select: {
                                    id: true,
                                    name: true,
                                    billingCycle: true,
                                },
                            },
                        },
                    },
                },
            },
        },
    });

    if (!refund) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Refund not found."
        );
    }

    return refund;
};



// Get All Audit Logs
const getAllAuditLogs = async (query:IGetAllAuditQuery)  => {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const andConditions: Prisma.AuditLogWhereInput[] = [];

    // Search
    if (query.search) {
        andConditions.push({
            OR: [
                {
                    action: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    entity: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    description: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    actor: {
                        is: {
                            email: {
                                contains: query.search,
                                mode: "insensitive",
                            },
                        },
                    },
                },
            ],
        });
    }

    // Action Filter
    if (query.action) {
        andConditions.push({
            action: query.action,
        });
    }

    // Entity Filter
    if (query.entity) {
        andConditions.push({
            entity: query.entity,
        });
    }

    // Actor Filter
    if (query.actorId) {
        andConditions.push({
            actorId: query.actorId,
        });
    }

    // Date Filter
    if (query.startDate || query.endDate) {
        andConditions.push({
            createdAt: {
                ...(query.startDate && {
                    gte: new Date(query.startDate),
                }),
                ...(query.endDate && {
                    lte: new Date(query.endDate),
                }),
            },
        });
    }

    const where: Prisma.AuditLogWhereInput = {
        AND: andConditions,
    };

    const [logs, total] = await prisma.$transaction([
        prisma.auditLog.findMany({
            where,
            skip,
            take: limit,
            orderBy: {
                createdAt: "desc",
            },
            include: {
                actor: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
        }),
        prisma.auditLog.count({ where }),
    ]);

    return {
        meta: {
            page,
            limit,
            total,
            totalPage: Math.ceil(total / limit),
        },
        data: logs,
    };
};

// Get Single Audit Log
const getAuditLogById = async (auditLogId: string) => {
    const auditLog = await prisma.auditLog.findUnique({
        where: {
            id: auditLogId,
        },
        include: {
            actor: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
            },
        },
    });

    if (!auditLog) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Audit log not found."
        );
    }

    return auditLog;
};




export const Super_Admin_Services = {
    getAllAuditLogs,
    getAuditLogById,
    getSingleRefund,
    getAllRefunds,
    getSinglePayment,
    getAllPayments,
    getSingleSubscription,
    getAllSubscriptions,
    getUserSubscriptions,
    getUserPayments,
    getUserOrganizations,
    deleteUser,
    updateUserStatus,
    updateUserRole,
    getSingleUser,
    getAllUsers,
    getDashboardOverview,
    getAllOrganizationRequests,
    reviewOrganizationRequest,
    getAllOrganizations,
    getSingleOrganization,
    updateOrganizationStatus,
    deleteOrganization,
    getOrganizationMembers,
}