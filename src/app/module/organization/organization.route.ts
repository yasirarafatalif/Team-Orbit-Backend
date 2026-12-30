
import { Router } from "express";
import { OrganizationController } from "./organization.controller";
import { auth } from "../../middleware/checkAuth";
import { Role } from "../../../generated/prisma/enums";
import { validateRequest } from "../../middleware/validation";
import { OrganizationValidations } from "./organization.validation";
import { upload } from "../../lib/multer";

const router = Router();

// apply for organization
router.post(
  "/",
  auth(Role.GUEST, Role.SUPER_ADMIN, Role.ORGANIZATION_OWNER),
  upload.single("OrganizationFile"),
  validateRequest(OrganizationValidations.ApplyOrganizationZodSchema),
  OrganizationController.applyForOrganization,
);

// Get All Public Organizations
router.get(
  "/public",
  validateRequest(
    OrganizationValidations.getPublicOrganizationsSchema
  ),
  OrganizationController.getPublicOrganizations
);


// Get Single Public Organization
router.get(
  "/public/:organizationId",
  validateRequest(
    OrganizationValidations.getPublicOrganizationDetailsSchema
  ),
  OrganizationController.getPublicOrganizationDetails
);

// Create Organization
router.post(
  "/create-organizations",
  auth(Role.ORGANIZATION_OWNER, Role.SUPER_ADMIN),
  upload.single("OrganizationImage"),
  validateRequest(OrganizationValidations.CreateOrganizationZodSchema),
  OrganizationController.createOrganization,
);

// Get My Organization Requests
router.get(
  "/my-requests",
  auth(
    Role.GUEST,
    Role.ORGANIZATION_OWNER,
    Role.SUPER_ADMIN
  ),
  OrganizationController.getMyOrganizationRequests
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
  ),
  OrganizationController.getSingleOrganization,
);



// get all members in organizations
router.get(
  "/:organizationId/members",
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
  "/:organizationId/members/:memberId",
  auth(
    Role.MEMBER,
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


router.get(
  "/:organizationId/invitations",
  auth(Role.ORGANIZATION_OWNER, Role.ORGANIZATION_ADMIN, Role.MANAGER, Role.MEMBER,),
  validateRequest(OrganizationValidations.getOrganizationInvitationsSchema),
  OrganizationController.getOrganizationInvitations
);

router.get(
  "/:organizationId/invitations/:invitationId",
  auth(Role.ORGANIZATION_OWNER, Role.ORGANIZATION_ADMIN, Role.MANAGER, Role.MEMBER, Role.SUPER_ADMIN),
  validateRequest(
    OrganizationValidations.getSingleOrganizationInvitationSchema
  ),
  OrganizationController.getSingleOrganizationInvitation
);



//Update Organization
router.patch(
  "/:organizationId",
  auth(Role.ORGANIZATION_OWNER, Role.ORGANIZATION_ADMIN),
  upload.single("OrganizationImage"),
  validateRequest(OrganizationValidations.UpdateOrganizationZodSchema),
  OrganizationController.updateOrganization,
);


// Update Organization Status
router.patch(
  "/:organizationId/status",
  auth(Role.SUPER_ADMIN),
  validateRequest(OrganizationValidations.updateOrganizationStatusSchema),
  OrganizationController.updateOrganizationStatus,
);

// Delete Organization
router.delete(
  "/:organizationId",
  auth(Role.ORGANIZATION_OWNER, Role.SUPER_ADMIN),
  validateRequest(OrganizationValidations.DeleteOrganizationZodSchema),
  OrganizationController.deleteOrganization,
);


export const OrganizationRoutes = router;
