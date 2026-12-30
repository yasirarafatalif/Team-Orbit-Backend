import z from "zod";
import { OrganizationRequestStatus, OrganizationStatus, PaymentStatus, RefundStatus, Role, SubscriptionStatus } from "../../../generated/prisma/enums";


const reviewOrganizationRequestSchema = z.object({
    params: z.object({
        requestId: z.string().uuid(),
    }),
    body: z.object({
        action: z.enum(["APPROVED", "REJECTED"]),
        rejectionReason: z.string().trim().min(5).max(500).optional(),
    }),
});

const getAllOrganizationRequestsSchema = z.object({
    query: z.object({
        page: z
            .string()
            .optional()
            .default("1"),

        limit: z
            .string()
            .optional()
            .default("10"),

        searchTerm: z
            .string()
            .optional(),

        status: z
            .enum(OrganizationRequestStatus)
            .optional(),
    }),
});

const getAllOrganizationsSchema = z.object({
    query: z.object({
        page: z.string().optional().default("1"),

        limit: z.string().optional().default("10"),

        searchTerm: z.string().trim().optional(),

        slug: z.string().trim().optional(),

        status: z.enum(OrganizationStatus).optional(),
    }),
});


const getSingleOrganizationSchema = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),
});


const updateOrganizationStatusSchema = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),

    body: z.object({
        status: z.enum(OrganizationStatus),
    }),
});


const deleteOrganizationSchema = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),
});

const getOrganizationMembersSchema = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),

    query: z.object({
        page: z.string().optional().default("1"),
        limit: z.string().optional().default("10"),
    }),
});

const getSingleUserSchema = z.object({
    params: z.object({
        userId: z.string().uuid("Invalid user ID"),
    }),
});

const UpdateUserStatusZodSchema = z.object({
    params: z.object({
        userId: z.string().uuid("Invalid user ID"),
    }),
    body: z.object({
        status: z.enum(["ACTIVE", "BLOCKED"]),
    })
});

const updateUserRoleSchema = z.object({
    params: z.object({
        userId: z.string().uuid("Invalid user ID"),
    }),

    body: z.object({
        role: z.enum([
            Role.GUEST,
            Role.MEMBER,
            Role.MANAGER,
            Role.ORGANIZATION_ADMIN,
            Role.ORGANIZATION_OWNER,
        ]),
    }),
});


const deleteUserSchema = z.object({
    params: z.object({
        userId: z.string().uuid("Invalid user ID"),
    }),
});


const getUserOrganizationsSchema = z.object({
    params: z.object({
        userId: z.string().uuid("Invalid user ID"),
    }),

    query: z.object({
        page: z.string().optional().default("1"),
        limit: z.string().optional().default("10"),
    }),
});

const getUserPaymentsSchema = z.object({
    params: z.object({
        userId: z.string().uuid("Invalid user ID"),
    }),
    query: z.object({
        page: z.string().optional().default("1"),
        limit: z.string().optional().default("10"),
    }),
});


const getUserSubscriptionsSchema = z.object({
    params: z.object({
        userId: z.string().uuid("Invalid user ID"),
    }),
    query: z.object({
        page: z.string().optional().default("1"),
        limit: z.string().optional().default("10"),
    }),
});

const getAllSubscriptionsSchema = z.object({
    query: z.object({
        page: z.string().optional().default("1"),
        limit: z.string().optional().default("10"),
        search: z.string().optional(),
        status: z.enum([
            SubscriptionStatus.ACTIVE,
            SubscriptionStatus.EXPIRED,
            SubscriptionStatus.CANCELLED,
            SubscriptionStatus.PENDING,
            SubscriptionStatus.PAST_DUE,
        ]).optional(),
        sortBy: z.enum([
            "createdAt",
            "startDate",
            "endDate",
            "status",
        ]).optional().default("createdAt"),
        sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
    }),
});


const getSingleSubscriptionSchema = z.object({
    params: z.object({
        subscriptionId: z.string().uuid("Invalid subscription ID"),
    }),
});


const getAllPaymentsSchema = z.object({
    query: z.object({
        page: z.string().default("1"),
        limit: z.string().default("10"),
        search: z.string().optional(),

        status: z.nativeEnum(PaymentStatus).optional(),

        sortBy: z.enum([
            "createdAt",
            "paidAt",
            "failedAt",
            "amount",
        ]).default("createdAt"),

        sortOrder: z.enum(["asc", "desc"]).default("desc"),
    }),
});


const getSinglePaymentSchema = z.object({
    params: z.object({
        paymentId: z.string().uuid("Invalid payment ID"),
    }),
});

const getAllRefundsSchema = z.object({
    query: z.object({
        page: z.string().default("1"),
        limit: z.string().default("10"),
        search: z.string().optional(),

        status: z.nativeEnum(RefundStatus).optional(),

        sortBy: z.enum([
            "createdAt",
            "updatedAt",
            "processedAt",
            "amount",
        ]).default("createdAt"),

        sortOrder: z.enum(["asc", "desc"]).default("desc"),
    }),
});


const getSingleRefundSchema = z.object({
    params: z.object({
        refundId: z.string().uuid("Invalid refund ID"),
    }),
});


const getAllAuditLogsSchema = z.object({
    query: z.object({
        page: z.string().optional(),
        limit: z.string().optional(),
        search: z.string().optional(),
        action: z.string().optional(),
        entity: z.string().optional(),
        actorId: z.string().uuid().optional(),
        startDate: z.string().datetime().optional(),
        endDate: z.string().datetime().optional(),
    }),
});

const getSingleAuditLogSchema = z.object({
    params: z.object({
        auditLogId: z.string().uuid(),
    }),
});





export const SuperAdminValidation = {
    getAllAuditLogsSchema,
    getSingleAuditLogSchema,
    getSingleRefundSchema,
    getAllRefundsSchema,
    getSinglePaymentSchema,
    getAllPaymentsSchema,
    getSingleSubscriptionSchema,
    getAllSubscriptionsSchema,
    getUserPaymentsSchema,
    getUserSubscriptionsSchema,
    getUserOrganizationsSchema,
    deleteUserSchema,
    updateUserRoleSchema,
    UpdateUserStatusZodSchema,
    getSingleUserSchema,
    getAllOrganizationRequestsSchema,
    reviewOrganizationRequestSchema,
    getAllOrganizationsSchema,
    getSingleOrganizationSchema,
    updateOrganizationStatusSchema,
    deleteOrganizationSchema,
    getOrganizationMembersSchema,
}