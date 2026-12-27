import { z } from "zod";
import { OrganizationMemberRole, OrganizationMemberStatus } from "../../../generated/prisma/enums";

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



export const OrganizationMemberValidation = {
    inviteMember,
    respondOrganizationInvitation,
    updateOrganizationMemberStatusSchema,
    removeOrganizationMember,
};