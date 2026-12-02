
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
  "/apply-for-organization",
  auth(Role.GUEST, Role.SUPER_ADMIN),
  upload.single("OrganizationFile"),
  validateRequest(OrganizationValidations.ApplyOrganizationZodSchema),
  OrganizationController.applyForOrganization,
);


// super_admin organization approval route
router.patch(
  "/:requestId/review",
  auth(Role.SUPER_ADMIN),
  validateRequest(OrganizationValidations.reviewOrganizationRequestSchema),
  OrganizationController.reviewOrganizationRequest
);


// Create Organization
router.post(
  "/create-organizations",
  auth(Role.ORGANIZATION_OWNER, Role.SUPER_ADMIN),
  upload.single("OrganizationImage"),
  validateRequest(OrganizationValidations.CreateOrganizationZodSchema),
  OrganizationController.createOrganization,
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
  "/:organizationId",
  auth(
    Role.ORGANIZATION_OWNER,
    Role.ORGANIZATION_ADMIN,
    Role.MANAGER,
    Role.MEMBER,
    Role.SUPER_ADMIN,
  ),
  OrganizationController.getSingleOrganization,
);

// Update Organization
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
