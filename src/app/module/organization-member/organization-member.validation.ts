import { z } from "zod";
import { OrganizationInvitationStatus, OrganizationMemberRole, OrganizationMemberStatus } from "../../../generated/prisma/enums";

const inviteMember = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),

    body: z.object({
        email: z.string().email("Invalid email address"),
        organizationRole: z.enum([
            OrganizationMemberRole.MEMBER,
            OrganizationMemberRole.MANAGER,
        ]),
    }),
});


const respondOrganizationInvitation = z.object({
    params: z.object({
        invitationId: z.string().uuid("Invalid Invitation ID"),
    }),
    body: z.object({
        token: z.string().min(1, "Invitation token is required"),
        action: z.enum(["ACCEPTED", "REJECTED"]),
    }),
});

const updateOrganizationMemberStatusSchema = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
        memberId: z.string().uuid("Invalid member ID"),
    }),

    body: z.object({
        status: z.enum(OrganizationMemberStatus),
        organizationRole: z.enum(OrganizationMemberRole)
    }),
});

const removeOrganizationMember = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
        memberId: z.string().uuid("Invalid member ID"),
    }),
});
const deleteOrganizationInvitation = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
        invitationId: z.string().uuid("Invalid invitation ID"),
    }),
});

const resendOrganizationInvitation = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
        invitationId: z.string().uuid("Invalid invitation ID"),
    }),
});

const getOrganizationInvitations = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),
    query: z.object({
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(10),
        search: z.string().trim().optional(),
        status: z.nativeEnum(OrganizationInvitationStatus).optional(),
    }),
});




export const OrganizationMemberValidation = {
    inviteMember,
    respondOrganizationInvitation,
    updateOrganizationMemberStatusSchema,
    removeOrganizationMember,
    deleteOrganizationInvitation,
    resendOrganizationInvitation,
    getOrganizationInvitations,
};