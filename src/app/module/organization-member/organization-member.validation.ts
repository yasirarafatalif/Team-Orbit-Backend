import { z } from "zod";
import { OrganizationMemberRole } from "../../../generated/prisma/enums";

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



export const OrganizationMemberValidation = {
    inviteMember,
    respondOrganizationInvitation,
};