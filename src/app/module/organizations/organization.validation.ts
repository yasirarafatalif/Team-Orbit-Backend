
import { z } from "zod";
import { OrganizationRequestStatus } from "../../../generated/prisma/enums";


const ApplyOrganizationZodSchema = z.object({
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
      "Slug must contain only lowercase letters, numbers and hyphens",
    ),

  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters")
    .optional()
    .or(z.literal("")),
});
const CreateOrganizationZodSchema = z.object({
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
      "Slug must contain only lowercase letters, numbers and hyphens",
    ),

  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters")
    .optional()
    .or(z.literal("")),
});

const reviewOrganizationRequestSchema = z.object({
  action: z.enum(["APPROVED", "REJECTED"]),
  rejectionReason: z.string().trim().min(5).max(500).optional(),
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

export const OrganizationValidations = {
  CreateOrganizationZodSchema,
  ApplyOrganizationZodSchema,
  getAllOrganizationRequestsSchema,
  reviewOrganizationRequestSchema
};
