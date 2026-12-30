import z from "zod";
import { OrganizationRequestStatus, OrganizationStatus, Role } from "../../../generated/prisma/enums";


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




export const SuperAdminValidation = {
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