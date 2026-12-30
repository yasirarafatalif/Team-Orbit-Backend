
import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { Role } from "../../../generated/prisma/enums";
import { validateRequest } from "../../middleware/validation";
import { SuperAdminValidation } from "./super_admin.validation";
import { Super_Admin_Controller } from "./super_admin.controller";

const router = Router();

// Get All Organizations
router.get(
    "/organizations",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getAllOrganizationsSchema),
    Super_Admin_Controller.getAllOrganizations
);

// Get All Organization Requests
router.get(
    "/organization-requests",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getAllOrganizationRequestsSchema),
    Super_Admin_Controller.getAllOrganizationRequests
);

// Get Organization Details
router.get(
    "/organizations/:organizationId",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getSingleOrganizationSchema),
    Super_Admin_Controller.getSingleOrganization
);

// Update Organization Status
router.patch(
    "/organizations/:organizationId/status",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.updateOrganizationStatusSchema),
    Super_Admin_Controller.updateOrganizationStatus
);

// Delete Organization
router.delete(
    "/organizations/:organizationId",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.deleteOrganizationSchema),
    Super_Admin_Controller.deleteOrganization
);

// Get Organization Members
router.get(
    "/organizations/:organizationId/members",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getOrganizationMembersSchema),
    Super_Admin_Controller.getOrganizationMembers
);

// Review Organization Request
router.patch(
    "/organization-requests/:requestId/review",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.reviewOrganizationRequestSchema),
    Super_Admin_Controller.reviewOrganizationRequest
);


router.get(
    "/dashboard/overview",
    auth(Role.SUPER_ADMIN),
    Super_Admin_Controller.getDashboardOverview
);

//User Management
router.get(
    "/users",
    auth(Role.SUPER_ADMIN),
    Super_Admin_Controller.getAllUsers
);


router.get(
    "/users/:userId",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getSingleUserSchema),
    Super_Admin_Controller.getSingleUser
);


router.patch(
    "/users/:userId/status",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.UpdateUserStatusZodSchema),
    Super_Admin_Controller.updateUserStatus
);


router.patch(
    "/users/:userId/role",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.updateUserRoleSchema),
    Super_Admin_Controller.updateUserRole
);


router.delete(
    "/users/:userId",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.deleteUserSchema),
    Super_Admin_Controller.deleteUser
);


router.get(
    "/users/:userId/organizations",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getUserOrganizationsSchema),
    Super_Admin_Controller.getUserOrganizations
);



router.get(
    "/users/:userId/payments",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getUserPaymentsSchema),
    Super_Admin_Controller.getUserPayments
);



router.get(
    "/users/:userId/subscriptions",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getUserSubscriptionsSchema),
    Super_Admin_Controller.getUserSubscriptions
);



export const SuperAdminRoutes = router;
