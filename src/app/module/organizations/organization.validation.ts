
import { z } from "zod";
import { OrganizationRequestStatus } from "../../../generated/prisma/enums";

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

export const OrganizationValidations = {
  CreateOrganizationZodSchema,
  ApplyOrganizationZodSchema,
  getAllOrganizationRequestsSchema,
  reviewOrganizationRequestSchema,
};
