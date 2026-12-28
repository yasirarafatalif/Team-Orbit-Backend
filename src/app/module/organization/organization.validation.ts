
import { z } from "zod";
import { OrganizationInvitationStatus, OrganizationMemberRole, OrganizationMemberStatus, OrganizationRequestStatus, OrganizationStatus } from "../../../generated/prisma/enums";



// Get All Public Organizations
const getPublicOrganizationsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),

    limit: z.coerce.number().int().min(1).max(100).optional(),

    search: z.string().trim().optional(),
  }),
});

// Get Single Public Organization
const getPublicOrganizationDetailsSchema = z.object({
  params: z.object({
    organizationId: z.string().uuid(
      "Invalid organization ID"
    ),
  }),
});

// Apply Organization
const ApplyOrganizationZodSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, "Organization name must be at least 2 characters")
      .max(100, "Organization name cannot exceed 100 characters"),

    slug: z
      .string()
      .trim()
      .min(2, "Slug must be at least 2 characters")
      .max(100, "Slug cannot exceed 100 characters")
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug must contain only lowercase letters, numbers and hyphens"
      ),

    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters")
      .optional()
      .or(z.literal("")),
  }),
});

// Create Organization
const CreateOrganizationZodSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, "Organization name must be at least 2 characters")
      .max(100, "Organization name cannot exceed 100 characters"),

    slug: z
      .string()
      .trim()
      .min(2, "Slug must be at least 2 characters")
      .max(100, "Slug cannot exceed 100 characters")
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug must contain only lowercase letters, numbers and hyphens"
      ),

    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters")
      .optional()
      .or(z.literal("")),
  }),
});

// Review Organization Request
const reviewOrganizationRequestSchema = z.object({
  params: z.object({
    requestId: z.string().uuid(),
  }),

  body: z.object({
    action: z.enum(["APPROVED", "REJECTED"]),

    rejectionReason: z
      .string()
      .trim()
      .min(5, "Rejection reason must be at least 5 characters")
      .max(500, "Rejection reason cannot exceed 500 characters")
      .optional(),
  }),
});

// Get All Organization Requests
const getAllOrganizationRequestsSchema = z.object({
  query: z.object({
    page: z.string().optional().default("1"),

    limit: z.string().optional().default("10"),

    searchTerm: z.string().optional(),

    status: z.enum(OrganizationRequestStatus).optional(),
  }),
});


const createOrganizationInvitationSchema = z.object({
  params: z.object({
    organizationId: z.string().uuid("Invalid organization ID"),
  }),
  body: z.object({
    email: z.string().email("Invalid email address"),
    organizationRole: z.enum([OrganizationMemberRole.MANAGER, OrganizationMemberRole.MEMBER]),
  }),
});

const getOrganizationInvitationsSchema = z.object({
  params: z.object({
    organizationId: z.string().uuid("Invalid organization ID"),
  }),
  query: z.object({
    page: z.string().optional(),
    limit: z.string().optional(),
    status: z
      .enum([
        "PENDING",
        "ACCEPTED",
        "DECLINED",
        "EXPIRED",
        "CANCELLED",
      ])
      .optional(),
    searchTerm: z.string().optional(),
  }),
});

const getSingleOrganizationInvitationSchema = z.object({
  params: z.object({
    organizationId: z.string().uuid("Invalid organization ID"),
    invitationId: z.string().uuid("Invalid invitation ID"),
  }),
});


const respondOrganizationInvitationSchema = z.object({
  body: z.object({
    token: z.string().min(1, "Invitation token is required"),
    action: z.enum(["ACCEPTED", "DECLINED"]),
  }),
});




const getOrganizationMembersSchema = z.object({
  params: z.object({
    organizationId: z.string().uuid("Invalid organization ID"),
  }),

  query: z.object({
    page: z.string().optional(),
    limit: z.string().optional(),
    searchTerm: z.string().optional(),

    organizationRole: z
      .enum(OrganizationMemberStatus)
      .optional(),

    status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),

    sortOrder: z.enum(["asc", "desc"]).optional(),
  }),
});

const getSingleOrganizationMemberSchema = z.object({
  params: z.object({
    organizationId: z.string().uuid("Invalid organization ID"),
    memberId: z.string().uuid("Invalid member ID"),
  }),
});

const updateOrganizationMemberSchema = z.object({
  params: z.object({
    organizationId: z.string().uuid("Invalid organization ID"),
    memberId: z.string().uuid("Invalid member ID"),
  }),

  body: z.object({
    organizationRole: z
      .enum([
        "ORGANIZATION_ADMIN",
        "MANAGER",
        "MEMBER",
      ])
      .optional(),

    status: z
      .enum(OrganizationMemberStatus)
      .optional(),
  })
});

const updateOrganizationStatusSchema = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid Organization Id."),
    }),

    body: z.object({
        status: z.nativeEnum(OrganizationStatus),
    }),
});

const UpdateOrganizationZodSchema = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid Organization Id."),
    }),

    body: z.object({
        name: z.string().min(2).max(100).optional(),

        description: z.string().max(1000).nullable().optional(),
    }),
});

const DeleteOrganizationZodSchema = z.object({
    params: z.object({
        organizationId: z.string().uuid(),
    }),
});

export const OrganizationValidations = {
  DeleteOrganizationZodSchema,
  UpdateOrganizationZodSchema,
  updateOrganizationStatusSchema,
  getPublicOrganizationsSchema,
  getPublicOrganizationDetailsSchema,
  CreateOrganizationZodSchema,
  ApplyOrganizationZodSchema,
  getAllOrganizationRequestsSchema,
  reviewOrganizationRequestSchema,
  createOrganizationInvitationSchema,
  getOrganizationInvitationsSchema,
  respondOrganizationInvitationSchema,
  getSingleOrganizationInvitationSchema,
  getOrganizationMembersSchema,
  getSingleOrganizationMemberSchema,
  updateOrganizationMemberSchema,
};
