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

export const OrganizationMemberRoutes = router;