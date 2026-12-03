import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { Role } from "../../../generated/prisma/enums";
import { validateRequest } from "../../middleware/validation";
import { SuperAdminValidation } from "./super_admin.validation";
import { Super_Admin_Controller } from "./super_admin.controller";

const router = Router();

router.get(
    "/organizations",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getAllOrganizationsSchema),
    Super_Admin_Controller.getAllOrganizations
);

// Get all organization requests
router.get(
    "/organization-requests",
    auth(Role.SUPER_ADMIN),
    validateRequest(
        SuperAdminValidation.getAllOrganizationRequestsSchema
    ),
    Super_Admin_Controller.getAllOrganizationRequests
);

// Get organization details
router.get(
    "/organizations/:organizationId",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getSingleOrganizationSchema),
    Super_Admin_Controller.getSingleOrganization
);

// Update organization status
router.patch(
    "/organizations/:organizationId/status",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.updateOrganizationStatusSchema),
    Super_Admin_Controller.updateOrganizationStatus
);

// Delete organization
router.delete(
    "/organizations/:organizationId",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.deleteOrganizationSchema),
    Super_Admin_Controller.deleteOrganization
);


// Get organization members
router.get(
    "/organizations/:organizationId/members",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getOrganizationMembersSchema),
    Super_Admin_Controller.getOrganizationMembers
);




// Review organization request (Approve / Reject)
router.patch(
    "/organization-requests/review/:requestId",
    auth(Role.SUPER_ADMIN),
    validateRequest(
        SuperAdminValidation.reviewOrganizationRequestSchema
    ),
    Super_Admin_Controller.reviewOrganizationRequest
);


export const SuperAdminRoutes = router;