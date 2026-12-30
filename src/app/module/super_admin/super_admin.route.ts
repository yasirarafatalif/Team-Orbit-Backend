
import { Router } from "express";

import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";

import { Role } from "../../../generated/prisma/enums";

import { SuperAdminValidation } from "./super_admin.validation";
import { Super_Admin_Controller } from "./super_admin.controller";

const router = Router();


// Organization Management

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


// Dashboard


// Get Dashboard Overview
router.get(
    "/dashboard/overview",
    auth(Role.SUPER_ADMIN),
    Super_Admin_Controller.getDashboardOverview
);


// User Management

// Get All Users
router.get(
    "/users",
    auth(Role.SUPER_ADMIN),
    Super_Admin_Controller.getAllUsers
);

// Get User Details
router.get(
    "/users/:userId",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getSingleUserSchema),
    Super_Admin_Controller.getSingleUser
);

// Update User Status
router.patch(
    "/users/:userId/status",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.UpdateUserStatusZodSchema),
    Super_Admin_Controller.updateUserStatus
);

// Update User Role
router.patch(
    "/users/:userId/role",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.updateUserRoleSchema),
    Super_Admin_Controller.updateUserRole
);

// Soft Delete User
router.delete(
    "/users/:userId",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.deleteUserSchema),
    Super_Admin_Controller.deleteUser
);

// Get User Organizations
router.get(
    "/users/:userId/organizations",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getUserOrganizationsSchema),
    Super_Admin_Controller.getUserOrganizations
);

// Get User Payment History
router.get(
    "/users/:userId/payments",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getUserPaymentsSchema),
    Super_Admin_Controller.getUserPayments
);

// Get User Subscription History
router.get(
    "/users/:userId/subscriptions",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getUserSubscriptionsSchema),
    Super_Admin_Controller.getUserSubscriptions
);


// Subscription Management

// Get All Subscriptions
router.get(
    "/subscriptions",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getAllSubscriptionsSchema),
    Super_Admin_Controller.getAllSubscriptions
);

// Get Single Subscription
router.get(
    "/subscriptions/:subscriptionId",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getSingleSubscriptionSchema),
    Super_Admin_Controller.getSingleSubscription
);


// Payment Management

// Get All Payments
router.get(
    "/payments",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getAllPaymentsSchema),
    Super_Admin_Controller.getAllPayments
);

// Get Single Payment
router.get(
    "/payments/:paymentId",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getSinglePaymentSchema),
    Super_Admin_Controller.getSinglePayment
);


router.get(
    "/refunds",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getAllRefundsSchema),
    Super_Admin_Controller.getAllRefunds
);


router.get(
    "/refunds/:refundId",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getSingleRefundSchema),
    Super_Admin_Controller.getSingleRefund
);


// Audit Logs
router.get(
    "/audit-logs",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getAllAuditLogsSchema),
    Super_Admin_Controller.getAllAuditLogs
);

router.get(
    "/audit-logs/:auditLogId",
    auth(Role.SUPER_ADMIN),
    validateRequest(SuperAdminValidation.getSingleAuditLogSchema),
    Super_Admin_Controller.getSingleAuditLog
);


export const SuperAdminRoutes = router;
