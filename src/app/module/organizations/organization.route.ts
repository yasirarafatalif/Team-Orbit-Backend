
import { Router } from "express";
import { OrganizationController } from "./organization.controller";
import { auth } from "../../middleware/checkAuth";
import { Role } from "../../../generated/prisma/enums";
import { validateRequest } from "../../middleware/validation";
import { OrganizationValidations } from "./organization.validation";
import { upload } from "../../lib/multer";

const router = Router();



// super_admin get all Request Organization

router.get(
  "/super_admin",
  auth(Role.SUPER_ADMIN),
  validateRequest(OrganizationValidations.getAllOrganizationRequestsSchema),
  OrganizationController.getAllOrganizationRequests
);


// apply for organization

router.post(
  "/apply-for-organization",
  auth(Role.GUEST, Role.SUPER_ADMIN, Role.ORGANIZATION_OWNER),
  upload.single("OrganizationFile"),
  validateRequest(OrganizationValidations.ApplyOrganizationZodSchema),
  OrganizationController.applyForOrganization,
);

// Create Organization
router.post(
  "/create-organizations",
  auth(Role.ORGANIZATION_OWNER, Role.SUPER_ADMIN),
  upload.single("OrganizationImage"),
  validateRequest(OrganizationValidations.CreateOrganizationZodSchema),
  OrganizationController.createOrganization,
);



// super_admin organization approval route
router.patch(
  "/:requestId/review",
  auth(Role.SUPER_ADMIN),
  validateRequest(OrganizationValidations.reviewOrganizationRequestSchema),
  OrganizationController.reviewOrganizationRequest
);


// Get My Organizations
router.get(
  "/my-organizations",
  auth(
    Role.ORGANIZATION_OWNER,
    Role.ORGANIZATION_ADMIN,
    Role.MANAGER,
    Role.MEMBER,
  ),
  OrganizationController.getMyOrganizations,
);

// Get Single Organization
router.get(
  "/my-organizations/:organizationId",
  auth(
    Role.ORGANIZATION_OWNER,
    Role.ORGANIZATION_ADMIN,
    Role.MANAGER,
    Role.MEMBER,
    Role.SUPER_ADMIN,
  ),
  OrganizationController.getSingleOrganization,
);



// get all members in organizations
router.get(
  "/organizations/:organizationId/members",
  auth(
    Role.MANAGER,
    Role.ORGANIZATION_ADMIN,
    Role.ORGANIZATION_OWNER,
    Role.SUPER_ADMIN
  ),
  validateRequest(
    OrganizationValidations.getOrganizationMembersSchema
  ),
  OrganizationController.getOrganizationMembers
);

// get single members in organizations
router.get(
  "/organizations/:organizationId/members/:memberId",
  auth(
    Role.MANAGER,
    Role.ORGANIZATION_ADMIN,
    Role.ORGANIZATION_OWNER,
    Role.SUPER_ADMIN
  ),
  validateRequest(
    OrganizationValidations.getSingleOrganizationMemberSchema
  ),
  OrganizationController.getSingleOrganizationMember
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
    OrganizationValidations.updateOrganizationMemberSchema
  ),
  OrganizationController.updateOrganizationMemberStatus
);

router.get(
  "/:organizationId/my-invitations",
  auth(Role.ORGANIZATION_OWNER, Role.ORGANIZATION_ADMIN, Role.MANAGER, Role.MEMBER,),
  validateRequest(OrganizationValidations.getOrganizationInvitationsSchema),
  OrganizationController.getOrganizationInvitations
);

router.post(
  "/organizations/:organizationId/invitations",
  auth(Role.ORGANIZATION_OWNER, Role.ORGANIZATION_ADMIN),
  validateRequest(OrganizationValidations.createOrganizationInvitationSchema),
  OrganizationController.createOrganizationInvitation
);

router.get(
  "/:organizationId/my-invitations/:invitationId",
  auth(),
  validateRequest(
    OrganizationValidations.getSingleOrganizationInvitationSchema
  ),
  OrganizationController.getSingleOrganizationInvitation
);

router.patch(
  "/:organizationId/invitations/:invitationId/respond",

  // in future role access update
  auth(),
  validateRequest(
    OrganizationValidations.respondOrganizationInvitationSchema
  ),
  OrganizationController.respondOrganizationInvitation
);

//Update Organization
router.patch(
  "/:organizationId",
  auth(Role.ORGANIZATION_OWNER, Role.ORGANIZATION_ADMIN),
  //   validateRequest(OrganizationValidations.UpdateOrganizationZodSchema),
  //   OrganizationController.updateOrganization,
);


// Update Organization Status
router.patch(
  "/:organizationId/status",
  auth(Role.SUPER_ADMIN),
  //   validateRequest(OrganizationValidations.UpdateOrganizationStatusZodSchema),
  //   OrganizationController.updateOrganizationStatus,
);

// Delete Organization
router.delete(
  "/:organizationId",
  auth(Role.ORGANIZATION_OWNER, Role.SUPER_ADMIN),
  //   OrganizationController.deleteOrganization,
);

// Super Admin Management
router.get(
  "/",
  auth(Role.SUPER_ADMIN),
  //   OrganizationController.getAllOrganizations,
);

export const OrganizationRoutes = router;
