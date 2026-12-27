import { Router } from "express";

import { Role } from "../../../generated/prisma/enums";
import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";
import { OrganizationMemberValidation } from "./organization-member.validation";
import { OrganizationMemberController } from "./organization-member.controller";

const router = Router();

router.post(
    "/organizations/:organizationId/invite",
    auth(
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN
    ),
    validateRequest(OrganizationMemberValidation.inviteMember),
    OrganizationMemberController.inviteMember
);

router.post(
    "/invitations/:invitationId/respond",
    auth(),
    validateRequest(
        OrganizationMemberValidation.respondOrganizationInvitation
    ),
    OrganizationMemberController.respondMemberInvitation
);

// update single organizations member status and role
router.patch(
    "/organizations/:organizationId/members/:memberId",
    auth(
        // Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN
    ),
    validateRequest(
        OrganizationMemberValidation.updateOrganizationMemberStatusSchema
    ),
    OrganizationMemberController.updateOrganizationMemberStatus
);

// Remove organization member
router.delete(
    "/organizations/:organizationId/members/:memberId",
    auth(
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN
    ),
    validateRequest(
        OrganizationMemberValidation.removeOrganizationMember
    ),
    OrganizationMemberController.removeOrganizationMember
);

export const OrganizationMemberRoutes = router;