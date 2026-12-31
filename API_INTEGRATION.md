# TeamOrbit Backend — API Integration Documentation

> **Purpose:** Central API reference for integrating the TeamOrbit backend with frontend applications.
>
> **Documentation Scope:** This document is based on the latest Express route definitions supplied for all documented modules.
>
> **Important:** Request payloads, response structures, database behavior, and detailed business rules must be verified against the corresponding validation, controller, service, and Prisma implementations.

---

# Table of Contents

1. Project API Overview
2. Authentication Module
3. Organization Module
4. Organization Member Module
5. Super Admin Module
6. User Management Module
7. Team Management Module
8. Project Management Module
9. Task Management Module
10. Plan Management Module
11. Subscription Module
12. Payment Module
13. Refund Module
14. Invoice Module
15. Authentication and Authorization
16. File Upload Configuration
17. Route Review and Security Notes
18. Documented Endpoint Summary
19. Documentation Completion Status

---

# 1. Project API Overview

## 1.1 Project Overview

TeamOrbit is a multi-tenant project management SaaS backend built with modular architecture.

The backend provides authentication, organization management, team collaboration, project management, task management, subscription billing, payment processing, refunds, invoices, and platform administration.

## 1.2 Technology Stack

| Component | Technology |
|---|---|
| Runtime | Node.js |
| Language | TypeScript |
| Backend Framework | Express.js |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT |
| Validation | Zod |
| File Upload | Multer |
| Image Storage | Cloudinary |
| Payment Gateway | SSLCommerz |
| Cache | Redis |
| Real-time Communication | Socket.IO |

## 1.3 API Base URLs

The following paths must be combined with the actual Express application mount paths.

| Module | Base URL |
|---|---|
| Authentication | `/api/v1/auth` |
| Organization | `/api/v1/organization-requests` |
| Organization Member | `/api/v1/organization-members` |
| Super Admin | `/api/v1/admin` |
| User Management | `/api/v1/users` |
| Team Management | `/api/v1/teams` |
| Project Management | `/api/v1/projects` |
| Task Management | `/api/v1/tasks` |
| Plan Management | `/api/v1/plans` |
| Subscription | `/api/v1/billing/subscriptions` |
| Payment | `/api/v1/billing/payments` |
| Refund | `/api/v1/billing/refunds` |
| Invoice | `/api/v1/billing/invoices` |

**Note:** Module mount paths other than those explicitly established in the supplied application configuration are provisional. Verify them against `app.ts`.

## 1.4 Request Lifecycle

| Step | Layer | Responsibility |
|---:|---|---|
| 1 | Frontend | Sends an HTTP request |
| 2 | Express Router | Matches the endpoint |
| 3 | Authentication Middleware | Verifies the authenticated user |
| 4 | Authorization | Checks configured global roles |
| 5 | Upload Middleware | Processes uploaded files when configured |
| 6 | Validation Middleware | Validates request data |
| 7 | Controller | Handles the request |
| 8 | Service | Executes business logic |
| 9 | Prisma ORM | Executes database operations |
| 10 | PostgreSQL | Stores or retrieves data |
| 11 | Response | Returns the result |

## 1.5 Global Roles

| Role | Description |
|---|---|
| `SUPER_ADMIN` | Platform-level administrator |
| `GUEST` | Guest or unassigned user |
| `MEMBER` | Organization member |
| `MANAGER` | Team or project manager |
| `ORGANIZATION_ADMIN` | Organization administrator |
| `ORGANIZATION_OWNER` | Organization owner |

Organization membership roles and global user roles should be distinguished when implementing resource-level authorization.

---

# 2. Authentication Module

**Base URL:** `/api/v1/auth`

**Controller:** `AuthController`

**Validation:** `AuthValidation`

## 2.1 Endpoint Mapping

| # | Method | Endpoint | Controller | Authentication |
|---:|---|---|---|---|
| 1 | POST | `/register` | `registerUser` | Public |
| 2 | POST | `/login` | `loginUser` | Public |
| 3 | PATCH | `/change-password` | `changePassword` | Required |
| 4 | POST | `/verify-email` | `verifyUser` | Public |
| 5 | POST | `/forget-password` | `forgetPassword` | Public |
| 6 | POST | `/reset-password` | `resetPassword` | Public |
| 7 | GET | `/me` | `getMe` | Required |
| 8 | POST | `/google` | `googleLogIn` | Public |
| 9 | POST | `/refresh-token` | `refreshToken` | Public |

## 2.2 Validation Mapping

| Endpoint | Validation Schema |
|---|---|
| Register | `UserRegistrationsZodSchema` |
| Login | `UserLoginZodSchema` |
| Change Password | `ChangePasswordZodSchema` |
| Verify Email | `EmailVerificationsZodSchema` |
| Forgot Password | `ForgotPasswordZodSchema` |
| Reset Password | `ResetPasswordZodSchema` |
| Google Login | `GoogleLoginZodSchema` |
| Refresh Token | `RefreshTokenZodSchema` |

## 2.3 Endpoint Responsibilities

| Endpoint | Responsibility |
|---|---|
| Register | Accepts user registration requests |
| Login | Authenticates users |
| Change Password | Processes authenticated password changes |
| Verify Email | Processes email verification |
| Forgot Password | Initiates password recovery |
| Reset Password | Processes password reset |
| Me | Retrieves authenticated user information |
| Google Login | Processes Google authentication |
| Refresh Token | Processes access-token refresh requests |

---

# 3. Organization Module

**Base URL:** `/api/v1/organization-requests`

**Controller:** `OrganizationController`

**Validation:** `OrganizationValidations`

## 3.1 Endpoint Mapping

| # | Method | Endpoint | Controller | Authentication |
|---:|---|---|---|---|
| 1 | POST | `/` | `applyForOrganization` | GUEST, SUPER_ADMIN, ORGANIZATION_OWNER |
| 2 | GET | `/public` | `getPublicOrganizations` | Public |
| 3 | GET | `/public/:organizationId` | `getPublicOrganizationDetails` | Public |
| 4 | POST | `/create-organizations` | `createOrganization` | ORGANIZATION_OWNER, SUPER_ADMIN |
| 5 | GET | `/my-requests` | `getMyOrganizationRequests` | GUEST, ORGANIZATION_OWNER, SUPER_ADMIN |
| 6 | GET | `/my-organizations` | `getMyOrganizations` | OWNER, ADMIN, MANAGER, MEMBER |
| 7 | GET | `/my-organizations/:organizationId` | `getSingleOrganization` | OWNER, ADMIN, MANAGER, MEMBER |
| 8 | GET | `/:organizationId/members` | `getOrganizationMembers` | MANAGER, ADMIN, OWNER, SUPER_ADMIN |
| 9 | GET | `/:organizationId/members/:memberId` | `getSingleOrganizationMember` | MEMBER, MANAGER, ADMIN, OWNER, SUPER_ADMIN |
| 10 | GET | `/:organizationId/invitations` | `getOrganizationInvitations` | OWNER, ADMIN, MANAGER, MEMBER |
| 11 | GET | `/:organizationId/invitations/:invitationId` | `getSingleOrganizationInvitation` | OWNER, ADMIN, MANAGER, MEMBER, SUPER_ADMIN |
| 12 | PATCH | `/:organizationId` | `updateOrganization` | OWNER, ADMIN |
| 13 | PATCH | `/:organizationId/status` | `updateOrganizationStatus` | SUPER_ADMIN |
| 14 | DELETE | `/:organizationId` | `deleteOrganization` | OWNER, SUPER_ADMIN |

## 3.2 Validation Mapping

| Endpoint | Validation |
|---|---|
| Apply Organization | `ApplyOrganizationZodSchema` |
| Public Organizations | `getPublicOrganizationsSchema` |
| Public Organization Details | `getPublicOrganizationDetailsSchema` |
| Create Organization | `CreateOrganizationZodSchema` |
| Get Organization Members | `getOrganizationMembersSchema` |
| Get Single Member | `getSingleOrganizationMemberSchema` |
| Get Organization Invitations | `getOrganizationInvitationsSchema` |
| Get Single Invitation | `getSingleOrganizationInvitationSchema` |
| Update Organization | `UpdateOrganizationZodSchema` |
| Update Organization Status | `updateOrganizationStatusSchema` |
| Delete Organization | `DeleteOrganizationZodSchema` |

## 3.3 Endpoint Responsibilities

- Submit organization applications.
- Retrieve publicly available organizations.
- Retrieve public organization details.
- Create organizations.
- Retrieve the authenticated user's organization applications.
- Retrieve associated organizations.
- Retrieve organization details.
- Manage organization member information.
- Retrieve organization invitations.
- Update organization information.
- Update organization status through Super Admin.
- Delete organizations.

---

# 4. Organization Member Module

**Base URL:** `/api/v1/organization-member`

**Controller:** `OrganizationMemberController`

**Validation:** `OrganizationMemberValidation`

## 4.1 Endpoint Mapping

| # | Method | Endpoint | Controller | Authentication |
|---:|---|---|---|---|
| 1 | POST | `/organizations/:organizationId/invite` | `inviteMember` | ADMIN, OWNER, SUPER_ADMIN |
| 2 | GET | `/invitations/my-invitations` | `getMyInvitations` | Required |
| 3 | GET | `/organizations/:organizationId/invitations` | `getOrganizationInvitations` | ADMIN, OWNER, SUPER_ADMIN |
| 4 | POST | `/invitations/:invitationId/respond` | `respondMemberInvitation` | Required |
| 5 | DELETE | `/organizations/:organizationId/invitations/:invitationId` | `deleteOrganizationInvitation` | ADMIN, OWNER, SUPER_ADMIN |
| 6 | PATCH | `/organizations/:organizationId/members/:memberId` | `updateOrganizationMemberStatus` | ADMIN, OWNER, SUPER_ADMIN |
| 7 | DELETE | `/organizations/:organizationId/members/:memberId` | `removeOrganizationMember` | ADMIN, OWNER, SUPER_ADMIN |

## 4.2 Validation Mapping

| Endpoint | Validation |
|---|---|
| Invite Member | `inviteMember` |
| Get Organization Invitations | `getOrganizationInvitations` |
| Respond to Invitation | `respondOrganizationInvitation` |
| Cancel Invitation | `deleteOrganizationInvitation` |
| Update Organization Member | `updateOrganizationMemberStatusSchema` |
| Remove Organization Member | `removeOrganizationMember` |

## 4.3 Endpoint Responsibilities

| Endpoint | Responsibility |
|---|---|
| Invite Member | Creates an organization invitation |
| My Invitations | Retrieves invitations associated with the authenticated user |
| Organization Invitations | Retrieves invitations for a specified organization |
| Respond to Invitation | Processes invitation acceptance or rejection |
| Cancel Invitation | Cancels an organization invitation |
| Update Member | Updates organization member information, status, or role according to implementation |
| Remove Member | Removes an organization membership |

---

# 5. Super Admin Module

**Base URL:** `/api/v1/super_admin`

**Controller:** `Super_Admin_Controller`

**Validation:** `SuperAdminValidation`

**Access:** `SUPER_ADMIN` only.

## 5.1 Organization Management

| # | Method | Endpoint | Controller |
|---:|---|---|---|
| 1 | GET | `/organizations` | `getAllOrganizations` |
| 2 | GET | `/organization-requests` | `getAllOrganizationRequests` |
| 3 | GET | `/organizations/:organizationId` | `getSingleOrganization` |
| 4 | PATCH | `/organizations/:organizationId/status` | `updateOrganizationStatus` |
| 5 | DELETE | `/organizations/:organizationId` | `deleteOrganization` |
| 6 | GET | `/organizations/:organizationId/members` | `getOrganizationMembers` |
| 7 | PATCH | `/organization-requests/:requestId/review` | `reviewOrganizationRequest` |

## 5.2 Dashboard

| # | Method | Endpoint | Controller |
|---:|---|---|---|
| 8 | GET | `/dashboard/overview` | `getDashboardOverview` |

## 5.3 User Management

| # | Method | Endpoint | Controller |
|---:|---|---|---|
| 9 | GET | `/users` | `getAllUsers` |
| 10 | GET | `/users/:userId` | `getSingleUser` |
| 11 | PATCH | `/users/:userId/status` | `updateUserStatus` |
| 12 | PATCH | `/users/:userId/role` | `updateUserRole` |
| 13 | DELETE | `/users/:userId` | `deleteUser` |
| 14 | GET | `/users/:userId/organizations` | `getUserOrganizations` |
| 15 | GET | `/users/:userId/payments` | `getUserPayments` |
| 16 | GET | `/users/:userId/subscriptions` | `getUserSubscriptions` |

## 5.4 Subscription Management

| # | Method | Endpoint | Controller |
|---:|---|---|---|
| 17 | GET | `/subscriptions` | `getAllSubscriptions` |
| 18 | GET | `/subscriptions/:subscriptionId` | `getSingleSubscription` |

## 5.5 Payment Management

| # | Method | Endpoint | Controller |
|---:|---|---|---|
| 19 | GET | `/payments` | `getAllPayments` |
| 20 | GET | `/payments/:paymentId` | `getSinglePayment` |

## 5.6 Refund Management

| # | Method | Endpoint | Controller |
|---:|---|---|---|
| 21 | GET | `/refunds` | `getAllRefunds` |
| 22 | GET | `/refunds/:refundId` | `getSingleRefund` |

## 5.7 Audit Log Management

| # | Method | Endpoint | Controller |
|---:|---|---|---|
| 23 | GET | `/audit-logs` | `getAllAuditLogs` |
| 24 | GET | `/audit-logs/:auditLogId` | `getSingleAuditLog` |

## 5.8 Validation Mapping

| Endpoint | Validation |
|---|---|
| All Organizations | `getAllOrganizationsSchema` |
| Organization Requests | `getAllOrganizationRequestsSchema` |
| Single Organization | `getSingleOrganizationSchema` |
| Update Organization Status | `updateOrganizationStatusSchema` |
| Delete Organization | `deleteOrganizationSchema` |
| Organization Members | `getOrganizationMembersSchema` |
| Review Organization Request | `reviewOrganizationRequestSchema` |
| Single User | `getSingleUserSchema` |
| Update User Status | `UpdateUserStatusZodSchema` |
| Update User Role | `updateUserRoleSchema` |
| Delete User | `deleteUserSchema` |
| User Organizations | `getUserOrganizationsSchema` |
| User Payments | `getUserPaymentsSchema` |
| User Subscriptions | `getUserSubscriptionsSchema` |
| All Subscriptions | `getAllSubscriptionsSchema` |
| Single Subscription | `getSingleSubscriptionSchema` |
| All Payments | `getAllPaymentsSchema` |
| Single Payment | `getSinglePaymentSchema` |
| All Refunds | `getAllRefundsSchema` |
| Single Refund | `getSingleRefundSchema` |
| All Audit Logs | `getAllAuditLogsSchema` |
| Single Audit Log | `getSingleAuditLogSchema` |

---

# 6. User Management Module

**Base URL:** `/api/v1/user`

**Controller:** `UserController`

**Validation:** `UserValidations`

## 6.1 Endpoint Mapping

| # | Method | Endpoint | Controller | Authentication |
|---:|---|---|---|---|
| 1 | PATCH | `/profile-image` | `uploadProfileImage` | Authenticated roles |
| 2 | PATCH | `/update-profile` | `updateProfile` | Authenticated roles |

## 6.2 Validation

| Endpoint | Validation |
|---|---|
| Profile Image | Multer upload middleware |
| Update Profile | `UpdateUserProfileZodSchema` |

## 6.3 Profile Image Upload

| Property | Details |
|---|---|
| HTTP Method | PATCH |
| Endpoint | `/api/v1/user/profile-image` |
| Middleware | `upload.single("profileImage")` |
| Multipart Field | `profileImage` |
| Controller | `UserController.uploadProfileImage` |

---

# 7. Team Management Module

**Base URL:** `/api/v1/team`

**Controller:** `TeamController`

**Validation:** `TeamValidation`

## 7.1 Endpoint Mapping

| # | Method | Endpoint | Controller | Authentication |
|---:|---|---|---|---|
| 1 | POST | `/organizations/:organizationId/create-team` | `createTeam` | ADMIN, OWNER |
| 2 | GET | `/organizations/:organizationId/teams` | `getAllTeams` | ADMIN, OWNER, MANAGER, MEMBER |
| 3 | GET | `/:teamId` | `getTeamDetails` | ADMIN, OWNER, MANAGER, MEMBER |
| 4 | GET | `/:teamId/members` | `getTeamMembers` | ADMIN, OWNER, MANAGER, MEMBER |
| 5 | POST | `/:teamId/members` | `addTeamMember` | ADMIN, OWNER, MANAGER |
| 6 | PATCH | `/:teamId/members/:memberId` | `updateTeamMember` | ADMIN, OWNER, MANAGER |
| 7 | DELETE | `/:teamId` | `deleteTeam` | ADMIN, OWNER, SUPER_ADMIN |
| 8 | DELETE | `/:teamId/members/:memberId` | `removeTeamMember` | ADMIN, OWNER, SUPER_ADMIN |
| 9 | GET | `/:teamId/overview` | `getTeamOverview` | ADMIN, OWNER, MANAGER, MEMBER |

## 7.2 Validation Mapping

| Endpoint | Validation |
|---|---|
| Create Team | `createTeamSchema` |
| Get All Teams | `getAllTeamsSchema` |
| Team Details | `getTeamDetailsSchema` |
| Team Members | `getTeamMembersSchema` |
| Add Team Member | `addTeamMemberSchema` |
| Update Team Member | `updateTeamMemberSchema` |
| Delete Team | `deleteTeamValidationSchema` |
| Remove Team Member | `removeTeamMemberValidationSchema` |
| Team Overview | `getTeamOverviewValidationSchema` |

## 7.3 Endpoint Responsibilities

- Create organization teams.
- Retrieve organization teams.
- Retrieve team information.
- Retrieve team members.
- Add team members.
- Update team member records.
- Delete teams.
- Remove team members.
- Retrieve team overview information.

---

# 8. Project Management Module

**Base URL:** `/api/v1/projects`

**Controller:** `ProjectController`

**Validation:** `ProjectValidation`

## 8.1 Endpoint Mapping

| # | Method | Endpoint | Controller | Authentication |
|---:|---|---|---|---|
| 1 | GET | `/:projectId` | `getSingleProject` | MANAGER, ADMIN, OWNER, SUPER_ADMIN, MEMBER |
| 2 | PATCH | `/:projectId` | `updateProject` | MANAGER, ADMIN, OWNER, SUPER_ADMIN |
| 3 | POST | `/:projectId/teams` | `assignTeamToProject` | MANAGER, ADMIN, OWNER, SUPER_ADMIN |
| 4 | GET | `/:projectId/teams` | `getProjectTeams` | Authenticated |
| 5 | GET | `/:projectId/teams/:teamId` | `getSingleProjectTeam` | MANAGER, ADMIN, OWNER, SUPER_ADMIN |
| 6 | POST | `/:organizationId/projects` | `createProject` | ADMIN, OWNER, SUPER_ADMIN |
| 7 | GET | `/:organizationId/projects` | `getAllProjects` | MANAGER, ADMIN, OWNER, SUPER_ADMIN, MEMBER |
| 8 | DELETE | `/:projectId` | `deleteProject` | ADMIN, OWNER, SUPER_ADMIN |
| 9 | GET | `/:projectId/overview` | `getProjectOverview` | MANAGER, ADMIN, OWNER, SUPER_ADMIN, MEMBER |
| 10 | GET | `/:projectId/statistics` | `getProjectStatistics` | MANAGER, ADMIN, OWNER, SUPER_ADMIN, MEMBER |

## 8.2 Validation Mapping

| Endpoint | Validation |
|---|---|
| Single Project | `getSingleProjectValidationSchema` |
| Update Project | `updateProjectValidationSchema` |
| Assign Team | `assignTeamValidationSchema` |
| Project Teams | `getProjectTeamsValidationSchema` |
| Single Project Team | `getSingleProjectTeamValidationSchema` |
| Create Project | `createProjectValidationSchema` |
| All Projects | `getAllProjectsValidationSchema` |
| Delete Project | `deleteProjectValidationSchema` |
| Project Overview | `getProjectOverviewValidationSchema` |
| Project Statistics | `getProjectStatisticsValidationSchema` |

## 8.3 Project-Team Relationship

| Component | Responsibility |
|---|---|
| Organization | Owns projects and teams |
| Project | Represents an organized unit of work |
| Team | Participates in assigned projects |
| Project-Team Relationship | Connects projects with teams |

The project-team relationship is managed through dedicated assignment endpoints.

---

# 9. Task Management Module

**Base URL:** `/api/v1/task-management`

**Controller:** `TaskManagementController`

**Validation:** `TaskManagementValidation`

## 9.1 Endpoint Mapping

| # | Method | Endpoint | Controller | Authentication |
|---:|---|---|---|---|
| 1 | POST | `/projects/:projectId/tasks` | `createTask` | MANAGER, ADMIN, OWNER, SUPER_ADMIN |
| 2 | GET | `/projects/:projectId/tasks` | `getAllTasks` | MANAGER, ADMIN, OWNER, SUPER_ADMIN, MEMBER |
| 3 | GET | `/tasks/:taskId` | `getSingleTask` | MANAGER, ADMIN, OWNER, SUPER_ADMIN, MEMBER |
| 4 | PATCH | `/tasks/:taskId` | `updateTask` | MANAGER, ADMIN, OWNER, SUPER_ADMIN |
| 5 | DELETE | `/tasks/:taskId` | `deleteTask` | MANAGER, ADMIN, OWNER, SUPER_ADMIN |
| 6 | GET | `/my-tasks` | `getMyTasks` | MANAGER, ADMIN, OWNER, SUPER_ADMIN, MEMBER |
| 7 | GET | `/teams/:teamId/tasks` | `getTeamTasks` | MANAGER, ADMIN, OWNER, SUPER_ADMIN, MEMBER |

## 9.2 Validation Mapping

| Endpoint | Validation |
|---|---|
| Create Task | `createTask` |
| All Tasks | `getAllTasks` |
| Single Task | `getSingleTask` |
| Update Task | `updateTask` |
| Delete Task | `deleteTaskValidationSchema` |
| My Tasks | `getMyTasks` |
| Team Tasks | `getTeamTasksZodSchema` |

## 9.3 Task Resource Relationships

| Resource | Relationship |
|---|---|
| Organization | Provides the organizational context |
| Project | Contains tasks |
| Team | Can be associated with tasks |
| User | Interacts with tasks through authorized team membership |

Task assignment and filtering rules must be confirmed from the task service implementation.

---

# 10. Plan Management Module

**Base URL:** `/api/v1/plan`

**Controller:** `PlanController`

**Validation:** `PlanValidation`

## 10.1 Endpoint Mapping

| # | Method | Endpoint | Controller | Authentication |
|---:|---|---|---|---|
| 1 | POST | `/` | `createPlan` | SUPER_ADMIN |
| 2 | GET | `/plans` | `getAllPlans` | Public |
| 3 | GET | `/:planId` | `getSinglePlan` | Public |
| 4 | PATCH | `/:planId` | `updatePlan` | SUPER_ADMIN |
| 5 | DELETE | `/:planId` | `deletePlan` | SUPER_ADMIN |

## 10.2 Validation Mapping

| Endpoint | Validation |
|---|---|
| Create Plan | `createPlan` |
| Single Plan | `getSinglePlan` |
| Update Plan | `updatePlan` |
| Delete Plan | `deletePlan` |

## 10.3 Endpoint Responsibilities

- Create subscription plans.
- Retrieve available plans.
- Retrieve individual plan details.
- Update plan information.
- Delete or deactivate plans according to service implementation.

---

# 11. Subscription Module

**Base URL:** `/api/v1/subscription`

**Controller:** `SubscriptionController`

**Validation:** `SubscriptionValidation`

## 11.1 Endpoint Mapping

| # | Method | Endpoint | Controller | Authentication |
|---:|---|---|---|---|
| 1 | POST | `/organizations/:organizationId` | `createSubscription` | SUPER_ADMIN, ORGANIZATION_OWNER |
| 2 | PATCH | `/:subscriptionId/cancel` | `cancelSubscription` | SUPER_ADMIN, OWNER, ADMIN |
| 3 | PATCH | `/:subscriptionId/resume` | `resumeSubscription` | SUPER_ADMIN, OWNER, ADMIN |
| 4 | POST | `/organizations/:organizationId/renew` | `renewSubscription` | SUPER_ADMIN, OWNER, ADMIN |
| 5 | GET | `/organizations/:organizationId` | `getCurrentSubscription` | SUPER_ADMIN, OWNER, ADMIN |
| 6 | GET | `/organizations/:organizationId/history` | `getSubscriptionHistory` | SUPER_ADMIN, OWNER, ADMIN |

## 11.2 Validation Mapping

| Endpoint | Validation |
|---|---|
| Create Subscription | `createSubscription` |
| Cancel Subscription | `cancelSubscription` |
| Resume Subscription | `resumeSubscription` |
| Renew Subscription | `renewSubscription` |
| Current Subscription | `getCurrentSubscription` |
| Subscription History | `getSubscriptionHistory` |

## 11.3 Subscription Responsibilities

- Create subscriptions for organizations.
- Schedule subscription cancellation.
- Resume eligible subscriptions.
- Request subscription renewal.
- Retrieve current subscription details.
- Retrieve subscription history.

## 11.4 Subscription Architecture

Subscriptions are organization-based.

The organization is the subscription owner, while user permissions determine who can manage the subscription.

Subscription limits and feature availability should be enforced by the backend service rather than trusted to frontend state.

---

# 12. Payment Module

**Base URL:** `/api/v1/payment`

**Controller:** `PaymentController`

**Validation:** `PaymentValidation`

## 12.1 Endpoint Mapping

| # | Method | Endpoint | Controller | Authentication |
|---:|---|---|---|---|
| 1 | POST | `/:subscriptionId` | `initPayment` | ORGANIZATION_OWNER |
| 2 | GET | `/:paymentId` | `getPaymentDetails` | ADMIN, SUPER_ADMIN, OWNER |
| 3 | GET | `/organizations/:organizationId` | `getPaymentHistory` | ADMIN, SUPER_ADMIN, OWNER |
| 4 | POST | `/sslcommerz/success` | `successPayment` | SUPER_ADMIN, OWNER |
| 5 | POST | `/sslcommerz/fail` | `failPayment` | SUPER_ADMIN, OWNER |
| 6 | POST | `/sslcommerz/cancel` | `cancelPayment` | SUPER_ADMIN, OWNER |

## 12.2 Validation Mapping

| Endpoint | Validation |
|---|---|
| Initialize Payment | `createPayment` |
| Payment Details | `getPaymentDetails` |
| Payment History | `getPaymentHistory` |
| Success Callback | No route validation configured |
| Fail Callback | No route validation configured |
| Cancel Callback | No route validation configured |

## 12.3 Endpoint Responsibilities

- Initialize payments for subscriptions.
- Retrieve payment details.
- Retrieve organization payment history.
- Process successful payment callbacks.
- Process failed payment callbacks.
- Process cancelled payment callbacks.

## 12.4 Payment Gateway Integration

The payment module integrates with SSLCommerz.

The frontend should follow the payment URL returned by the backend. Payment status should be considered authoritative only after backend-side gateway verification and successful database processing.

**Security note:** Gateway callback authentication and signature verification must be reviewed. Route-level JWT authentication alone should not be assumed to establish the authenticity of a payment gateway callback.

---

# 13. Refund Module

**Base URL:** `/api/v1/refund`

**Controller:** `RefundController`

**Validation:** `RefundValidation`

## 13.1 Endpoint Mapping

| # | Method | Endpoint | Controller | Authentication |
|---:|---|---|---|---|
| 1 | POST | `/payments/:paymentId` | `createRefund` | SUPER_ADMIN, OWNER, ADMIN |
| 2 | GET | `/payments/:paymentId` | `getPaymentRefunds` | SUPER_ADMIN, OWNER, ADMIN |
| 3 | GET | `/:refundId` | `getRefundDetails` | SUPER_ADMIN, OWNER, ADMIN |
| 4 | GET | `/:refundId/status` | `checkRefundStatus` | SUPER_ADMIN, OWNER, ADMIN |

## 13.2 Validation Mapping

| Endpoint | Validation |
|---|---|
| Create Refund | `createRefund` |
| Payment Refund History | `getPaymentRefunds` |
| Refund Details | `getRefundDetails` |
| Refund Status | `getRefundDetails` |

## 13.3 Endpoint Responsibilities

- Create refund requests for payments.
- Retrieve refund history for a payment.
- Retrieve individual refund details.
- Check refund processing status.

Refund approval, gateway processing, and status transitions must be verified against the refund service.

---

# 14. Invoice Module

**Base URL:** `/api/v1/invoice`

**Controller:** `InvoiceController`

**Validation:** `InvoiceValidation`

## 14.1 Endpoint Mapping

| # | Method | Endpoint | Controller | Authentication |
|---:|---|---|---|---|
| 1 | GET | `/organizations/:organizationId/invoices` | `getOrganizationInvoices` | Required |
| 2 | GET | `/my-invoices` | `getMyInvoices` | Required |
| 3 | GET | `/:invoiceId` | `getInvoiceDetails` | Required |
| 4 | GET | `/:invoiceId/download` | `downloadInvoice` | Required |

## 14.2 Validation Mapping

| Endpoint | Validation |
|---|---|
| Organization Invoices | `getOrganizationInvoices` |
| My Invoices | `getMyInvoices` |
| Invoice Details | `getInvoiceDetails` |
| Download Invoice | `downloadInvoice` |

## 14.3 Endpoint Responsibilities

- Retrieve organization invoices.
- Retrieve invoices associated with the authenticated user.
- Retrieve invoice details.
- Download an invoice.

Invoice access should be restricted to users authorized to access the associated payment or organization.

---

# 15. Authentication and Authorization

## 15.1 Authentication Middleware

The backend uses the `auth()` middleware to authenticate requests.

| Configuration | Meaning |
|---|---|
| No `auth()` middleware | No route-level authentication configured |
| `auth()` | Authentication required without explicit global role arguments |
| `auth(Role.SUPER_ADMIN)` | Only Super Admin global role accepted |
| `auth(Role.X, Role.Y)` | One of the specified global roles must be accepted |

## 15.2 Authorization Responsibilities

Route-level role restrictions do not replace service-level authorization.

Services should verify:

- Organization membership.
- Organization ownership.
- Organization-specific member roles.
- Project access.
- Team membership.
- Resource ownership.
- Subscription management permissions.
- Payment and invoice access permissions.

## 15.3 Important Security Considerations

- Verify JWT signatures and expiration.
- Validate the user's current database status.
- Do not trust user IDs supplied by clients for ownership decisions.
- Prevent cross-organization resource access.
- Validate gateway callbacks independently.
- Never expose private payment information to unauthorized users.
- Enforce permission checks inside service methods.

---

# 16. File Upload Configuration

The following multipart upload fields are explicitly present in the supplied routes.

| Module | Endpoint | Method | Field Name |
|---|---|---|---|
| Organization | `/` | POST | `OrganizationFile` |
| Organization | `/create-organizations` | POST | `OrganizationImage` |
| Organization | `/:organizationId` | PATCH | `OrganizationImage` |
| User | `/profile-image` | PATCH | `profileImage` |

## 16.1 Frontend Multipart Example

```ts
const formData = new FormData();

formData.append("profileImage", file);

await axios.patch(
    `${API_URL}/api/v1/user/profile-image`,
    formData,
    {
        withCredentials: true,
    }
);
```

The field name must match the backend Multer configuration.

File type, size restrictions, and storage behavior should be verified in the Multer and upload service configuration.

---

# 17. Route Review and Security Notes

The following observations are based on the supplied route files.

| # | Module | Observation | Recommended Review |
|---:|---|---|---|
| 1 | Team | `ORGANIZATION_ADMIN` appears multiple times in role arrays | Remove duplicate entries |
| 2 | Project | Project team listing uses `auth()` without explicit role arguments | Confirm service-level resource authorization |
| 3 | Payment | SSLCommerz callbacks use JWT role authentication | Verify gateway callback design and authenticity |
| 4 | Refund | Refund status uses `getRefundDetails` validation | Confirm that the same schema is appropriate |
| 5 | Subscription | ADMIN can cancel and resume subscriptions | Verify organization-level permission checks |
| 6 | Invoice | Invoice routes use `auth()` without explicit roles | Verify organization and payment ownership |
| 7 | Organization | Public routes have no authentication | Ensure only intentionally public data is returned |
| 8 | Organization Member | Invitation response uses authenticated access | Verify invitation token and recipient ownership |
| 9 | User | Profile image upload has no Zod validation | Verify Multer file type and size limits |
| 10 | Project | `/:projectId/teams` route appears before `/:projectId/teams/:teamId` | Confirm expected route matching and validation behavior |
| 11 | Team | Several route role arrays contain duplicate organization admin roles | Clean up route declarations |
| 12 | Organization | Organization update permits ADMIN and OWNER | Verify whether both roles should have all update permissions |

## 17.1 Additional Production Checks

- Apply rate limiting to authentication endpoints.
- Protect password reset and email verification flows.
- Verify refresh-token rotation and invalidation.
- Use idempotency protection for payment callbacks.
- Ensure database transactions protect related billing operations.
- Validate pagination and filtering on list endpoints.
- Avoid logging passwords, tokens, payment secrets, or sensitive invitation data.
- Verify organization membership before joining Socket.IO rooms.
- Revalidate or revoke Socket.IO access when membership changes.

---

# 18. Documented Endpoint Summary

## 18.1 Endpoint Count by Module

| # | Module | Routes |
|---:|---|---:|
| 1 | Authentication | 9 |
| 2 | Organization | 14 |
| 3 | Organization Member | 7 |
| 4 | Super Admin | 24 |
| 5 | User Management | 2 |
| 6 | Team Management | 9 |
| 7 | Project Management | 10 |
| 8 | Task Management | 7 |
| 9 | Plan Management | 5 |
| 10 | Subscription | 6 |
| 11 | Payment | 6 |
| 12 | Refund | 4 |
| 13 | Invoice | 4 |
| | **Total** | **107** |

The count includes active route definitions from the latest supplied route files. Commented-out routes are excluded.

## 18.2 Module Coverage

| Module | Documented |
|---|---|
| Authentication | Yes |
| Organization | Yes |
| Organization Member | Yes |
| Super Admin | Yes |
| User Management | Yes |
| Team Management | Yes |
| Project Management | Yes |
| Task Management | Yes |
| Plan Management | Yes |
| Subscription | Yes |
| Payment | Yes |
| Refund | Yes |
| Invoice | Yes |

---

# 19. Documentation Completion Status

| Documentation Item | Status |
|---|---|
| Module names | Documented |
| Route methods and paths | Documented |
| Controller handlers | Documented |
| Validation schema references | Documented |
| Route-level authentication | Documented |
| Route-level global roles | Documented |
| Multipart upload fields | Documented |
| Request body field details | Pending validation source review |
| Query parameter details | Pending validation source review |
| Controller response structures | Pending controller review |
| Business logic | Pending service review |
| Database relationships | Pending Prisma and service review |
| Exact error responses | Pending controller and error-handler review |
| Socket.IO event contracts | Pending Socket.IO implementation review |
| Complete frontend examples | Pending payload and response verification |

---

# Final Note

This document serves as the central route-level API integration reference for the TeamOrbit backend.

It covers authentication, organization management, organization membership, user administration, team management, project management, task management, subscription billing, payment processing, refund management, invoice management, and platform administration.

For complete production-ready frontend integration, the remaining controller, service, validation, Prisma, and application configuration details should be reviewed and added without assuming undocumented behavior.
