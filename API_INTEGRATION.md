# TeamOrbit Backend — API Integration Documentation

> **Purpose:** Central reference for integrating the TeamOrbit backend APIs with a frontend application.
>
> **Documentation status:** Route-level documentation based on the Express route files supplied for Authentication, Organization, Super Admin, Project, Task Management, Team, and User modules.
>
> **Important scope note:** The route files identify endpoints, middleware, validation schemas, controller handlers, and route-level role restrictions. Controller and service source code was not supplied with these routes, so internal service logic, exact request/response payloads, database queries, and error messages are not assumed here. Those details should be added after reviewing the corresponding controller, service, and validation files.

---

## Table of Contents

1. [Project API Overview](#1-project-api-overview)
2. [Authentication Module](#2-authentication-module)
3. [Organization Module](#3-organization-module)
4. [Super Admin Module](#4-super-admin-module)
5. [User Management Module](#5-user-management-module)
6. [Team Management Module](#6-team-management-module)
7. [Project Management Module](#7-project-management-module)
8. [Task Management Module](#8-task-management-module)
9. [Authentication and Validation Notes](#9-authentication-and-validation-notes)
10. [Route Review Notes](#10-route-review-notes)
11. [Documented Endpoint Summary](#11-documented-endpoint-summary)

---

# 1. Project API Overview

TeamOrbit is organized into separate Express modules. Each module exposes routes through its own router and delegates request handling to controller methods.

## 1.1 API Base URLs

The following base paths are based on the application route mounts previously provided for this project.

| Module | Base URL |
|---|---|
| Authentication | `/api/v1/auth` |
| Organization | `/api/v1/organization-requests` |
| Super Admin | `/api/v1/super_admin` |
| User Management | `/api/v1/user` |
| Team Management | `/api/v1/team` |
| Project Management | `/api/v1/projects` |
| Task Management | `/api/v1/task-management` |

> Replace `{{BASE_URL}}` in the examples below with the deployed backend URL, for example your local development server or production API domain.

## 1.2 Request Lifecycle

| Sequence | Layer | Responsibility |
|---:|---|---|
| 1 | Client / Frontend | Sends an HTTP request to an API endpoint. |
| 2 | Express Router | Matches the HTTP method and route path. |
| 3 | Authentication Middleware | Verifies the authenticated user and, where configured, checks the user's global role. |
| 4 | Upload Middleware | Processes uploaded files on routes configured with Multer. |
| 5 | Validation Middleware | Validates request data using the assigned validation schema. |
| 6 | Controller | Receives the request and coordinates the response. |
| 7 | Service | Executes application business logic, where used by the controller. |
| 8 | Prisma ORM | Performs database operations, where used by the service. |
| 9 | PostgreSQL | Persists and retrieves application data. |
| 10 | Response | Returns the result to the client. |

---

# 2. Authentication Module

## 2.1 Module Overview

| Property | Details |
|---|---|
| Module | Authentication |
| Base URL | `/api/v1/auth` |
| Controller | `AuthController` |
| Validation | `AuthValidation` |
| Purpose | User registration, login, password management, email verification, Google login, current-user retrieval, and token refresh. |

## 2.2 Endpoint Mapping

| # | Method | Endpoint | Controller Handler | Validation | Route Authentication |
|---:|---|---|---|---|---|
| 1 | POST | `/register` | `registerUser` | `UserRegistrationsZodSchema` | Public |
| 2 | POST | `/login` | `loginUser` | `UserLoginZodSchema` | Public |
| 3 | PATCH | `/change-password` | `changePassword` | `ChangePasswordZodSchema` | Required |
| 4 | POST | `/verify-email` | `verifyUser` | `EmailVerificationsZodSchema` | Public |
| 5 | POST | `/forget-password` | `forgetPassword` | `ForgotPasswordZodSchema` | Public |
| 6 | POST | `/reset-password` | `resetPassword` | `ResetPasswordZodSchema` | Public |
| 7 | GET | `/me` | `getMe` | No route validation configured | Required |
| 8 | POST | `/google` | `googleLogIn` | `GoogleLoginZodSchema` | Public |
| 9 | POST | `/refresh-token` | `refreshToken` | `RefreshTokenZodSchema` | Public |

## 2.3 Endpoint Details

### 2.3.1 Register User

| Property | Details |
|---|---|
| Method | `POST` |
| Full Endpoint | `/api/v1/auth/register` |
| Controller | `AuthController.registerUser` |
| Validation | `AuthValidation.UserRegistrationsZodSchema` |
| Authentication | Not required |
| Purpose | Accepts a user registration request. |

### 2.3.2 Login User

| Property | Details |
|---|---|
| Method | `POST` |
| Full Endpoint | `/api/v1/auth/login` |
| Controller | `AuthController.loginUser` |
| Validation | `AuthValidation.UserLoginZodSchema` |
| Authentication | Not required |
| Purpose | Accepts a user login request. |

### 2.3.3 Change Password

| Property | Details |
|---|---|
| Method | `PATCH` |
| Full Endpoint | `/api/v1/auth/change-password` |
| Controller | `AuthController.changePassword` |
| Validation | `AuthValidation.ChangePasswordZodSchema` |
| Authentication | Required |
| Allowed Global Roles | `GUEST`, `SUPER_ADMIN`, `MANAGER`, `MEMBER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER` |
| Purpose | Allows an authenticated user to submit a password-change request. |

### 2.3.4 Verify Email

| Property | Details |
|---|---|
| Method | `POST` |
| Full Endpoint | `/api/v1/auth/verify-email` |
| Controller | `AuthController.verifyUser` |
| Validation | `AuthValidation.EmailVerificationsZodSchema` |
| Authentication | Not required |
| Purpose | Accepts an email-verification request. |

### 2.3.5 Forgot Password

| Property | Details |
|---|---|
| Method | `POST` |
| Full Endpoint | `/api/v1/auth/forget-password` |
| Controller | `AuthController.forgetPassword` |
| Validation | `AuthValidation.ForgotPasswordZodSchema` |
| Authentication | Not required |
| Purpose | Starts the password-recovery request flow. |

### 2.3.6 Reset Password

| Property | Details |
|---|---|
| Method | `POST` |
| Full Endpoint | `/api/v1/auth/reset-password` |
| Controller | `AuthController.resetPassword` |
| Validation | `AuthValidation.ResetPasswordZodSchema` |
| Authentication | Not required |
| Purpose | Accepts a password-reset request. |

### 2.3.7 Get Current User

| Property | Details |
|---|---|
| Method | `GET` |
| Full Endpoint | `/api/v1/auth/me` |
| Controller | `AuthController.getMe` |
| Validation | No route validation configured |
| Authentication | Required |
| Allowed Global Roles | `GUEST`, `SUPER_ADMIN`, `MANAGER`, `MEMBER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER` |
| Purpose | Retrieves the currently authenticated user's information. |

### 2.3.8 Google Login

| Property | Details |
|---|---|
| Method | `POST` |
| Full Endpoint | `/api/v1/auth/google` |
| Controller | `AuthController.googleLogIn` |
| Validation | `AuthValidation.GoogleLoginZodSchema` |
| Authentication | Not required |
| Purpose | Accepts a Google authentication request. |

### 2.3.9 Refresh Token

| Property | Details |
|---|---|
| Method | `POST` |
| Full Endpoint | `/api/v1/auth/refresh-token` |
| Controller | `AuthController.refreshToken` |
| Validation | `AuthValidation.RefreshTokenZodSchema` |
| Authentication | Not required at the route middleware level |
| Purpose | Accepts a refresh-token request. |

---

# 3. Organization Module

## 3.1 Module Overview

| Property | Details |
|---|---|
| Module | Organization |
| Base URL | `/api/v1/organization-requests` |
| Controller | `OrganizationController` |
| Validation | `OrganizationValidations` |
| Upload Middleware | Multer (`upload.single`) on organization application and creation routes |
| Purpose | Organization applications, organization creation, organization retrieval, member management, and invitation management. |

## 3.2 Endpoint Mapping

| # | Method | Endpoint | Controller Handler | Validation | Route Authentication / Access |
|---:|---|---|---|---|---|
| 1 | GET | `/super_admin` | `getAllOrganizationRequests` | `getAllOrganizationRequestsSchema` | `SUPER_ADMIN` |
| 2 | POST | `/apply-for-organization` | `applyForOrganization` | `ApplyOrganizationZodSchema` | `GUEST`, `SUPER_ADMIN`, `ORGANIZATION_OWNER` |
| 3 | POST | `/create-organizations` | `createOrganization` | `CreateOrganizationZodSchema` | `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 4 | PATCH | `/:requestId/review` | `reviewOrganizationRequest` | `reviewOrganizationRequestSchema` | `SUPER_ADMIN` |
| 5 | GET | `/my-organizations` | `getMyOrganizations` | No route validation configured | `ORGANIZATION_OWNER`, `ORGANIZATION_ADMIN`, `MANAGER`, `MEMBER` |
| 6 | GET | `/my-organizations/:organizationId` | `getSingleOrganization` | No route validation configured | `ORGANIZATION_OWNER`, `ORGANIZATION_ADMIN`, `MANAGER`, `MEMBER`, `SUPER_ADMIN` |
| 7 | GET | `/organizations/:organizationId/members` | `getOrganizationMembers` | `getOrganizationMembersSchema` | `MANAGER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 8 | GET | `/organizations/:organizationId/members/:memberId` | `getSingleOrganizationMember` | `getSingleOrganizationMemberSchema` | `MANAGER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 9 | PATCH | `/organizations/:organizationId/members/:memberId` | `updateOrganizationMemberStatus` | `updateOrganizationMemberSchema` | `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 10 | GET | `/:organizationId/my-invitations` | `getOrganizationInvitations` | `getOrganizationInvitationsSchema` | `ORGANIZATION_OWNER`, `ORGANIZATION_ADMIN`, `MANAGER`, `MEMBER` |
| 11 | POST | `/organizations/:organizationId/invitations` | `createOrganizationInvitation` | `createOrganizationInvitationSchema` | `ORGANIZATION_OWNER`, `ORGANIZATION_ADMIN` |
| 12 | GET | `/:organizationId/my-invitations/:invitationId` | `getSingleOrganizationInvitation` | `getSingleOrganizationInvitationSchema` | Authenticated (`auth()`) |
| 13 | PATCH | `/:organizationId/invitations/:invitationId/respond` | `respondOrganizationInvitation` | `respondOrganizationInvitationSchema` | Authenticated (`auth()`) |
| 14 | PATCH | `/:organizationId` | No handler configured | Commented out | `ORGANIZATION_OWNER`, `ORGANIZATION_ADMIN` |
| 15 | PATCH | `/:organizationId/status` | No handler configured | Commented out | `SUPER_ADMIN` |
| 16 | DELETE | `/:organizationId` | No handler configured | Not configured | `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 17 | GET | `/` | No handler configured | Not configured | `SUPER_ADMIN` |

## 3.3 Endpoint Responsibilities

| # | API | Responsibility |
|---:|---|---|
| 1 | Get All Organization Requests | Retrieves organization applications for Super Admin review. |
| 2 | Apply for Organization | Submits an organization application. Uses a single uploaded file field named `OrganizationFile`. |
| 3 | Create Organization | Accepts an organization creation request. Uses a single uploaded file field named `OrganizationImage`. |
| 4 | Review Organization Request | Processes a review request for a specific organization application. |
| 5 | Get My Organizations | Retrieves organizations associated with the authenticated user. |
| 6 | Get Single Organization | Retrieves a specific organization associated with the requested organization ID. |
| 7 | Get Organization Members | Retrieves members of a specified organization. |
| 8 | Get Single Organization Member | Retrieves one member record from a specified organization. |
| 9 | Update Organization Member | Handles an update to a member's status and/or role, according to the validation and controller implementation. |
| 10 | Get Organization Invitations | Retrieves invitations associated with an organization and the authenticated user, according to service logic. |
| 11 | Create Organization Invitation | Creates an invitation for a specified organization. |
| 12 | Get Single Organization Invitation | Retrieves a specific invitation. |
| 13 | Respond to Organization Invitation | Accepts or declines an invitation response request, according to service logic. |
| 14 | Update Organization | Route exists, but controller and validation are currently commented out. |
| 15 | Update Organization Status | Route exists, but controller and validation are currently commented out. |
| 16 | Delete Organization | Route exists, but controller is currently commented out. |
| 17 | Get All Organizations | Route exists, but controller is currently commented out. |

## 3.4 File Upload Routes

| Endpoint | HTTP Method | Multer Configuration | Form Field |
|---|---|---|---|
| `/apply-for-organization` | POST | `upload.single("OrganizationFile")` | `OrganizationFile` |
| `/create-organizations` | POST | `upload.single("OrganizationImage")` | `OrganizationImage` |

> These routes use multipart file upload middleware before request validation and controller execution.

---

# 4. Super Admin Module

## 4.1 Module Overview

| Property | Details |
|---|---|
| Module | Super Admin |
| Base URL | `/api/v1/super_admin` |
| Controller | `Super_Admin_Controller` |
| Validation | `SuperAdminValidation` |
| Authentication | Required |
| Access | `SUPER_ADMIN` only |
| Purpose | Provides platform-level organization administration and organization request review. |

## 4.2 Endpoint Mapping

| # | Method | Endpoint | Controller Handler | Validation | Access |
|---:|---|---|---|---|---|
| 1 | GET | `/organizations` | `getAllOrganizations` | `getAllOrganizationsSchema` | `SUPER_ADMIN` |
| 2 | GET | `/organization-requests` | `getAllOrganizationRequests` | `getAllOrganizationRequestsSchema` | `SUPER_ADMIN` |
| 3 | GET | `/organizations/:organizationId` | `getSingleOrganization` | `getSingleOrganizationSchema` | `SUPER_ADMIN` |
| 4 | PATCH | `/organizations/:organizationId/status` | `updateOrganizationStatus` | `updateOrganizationStatusSchema` | `SUPER_ADMIN` |
| 5 | DELETE | `/organizations/:organizationId` | `deleteOrganization` | `deleteOrganizationSchema` | `SUPER_ADMIN` |
| 6 | GET | `/organizations/:organizationId/members` | `getOrganizationMembers` | `getOrganizationMembersSchema` | `SUPER_ADMIN` |
| 7 | PATCH | `/organization-requests/review/:requestId` | `reviewOrganizationRequest` | `reviewOrganizationRequestSchema` | `SUPER_ADMIN` |

## 4.3 Endpoint Responsibilities

| # | API | Responsibility |
|---:|---|---|
| 1 | Get All Organizations | Retrieves organizations across the platform. |
| 2 | Get All Organization Requests | Retrieves organization applications awaiting or undergoing review. |
| 3 | Get Single Organization | Retrieves details for a specific organization. |
| 4 | Update Organization Status | Changes the status of a specified organization. |
| 5 | Delete Organization | Handles deletion of a specified organization. |
| 6 | Get Organization Members | Retrieves members of a specified organization. |
| 7 | Review Organization Request | Approves or rejects an organization application, according to the review implementation. |

---

# 5. User Management Module

## 5.1 Module Overview

| Property | Details |
|---|---|
| Module | User Management |
| Base URL | `/api/v1/user` |
| Controller | `UserController` |
| Validation | `UserValidations` |
| Upload Middleware | Multer on profile-image route |
| Purpose | Manages user profile information, profile image uploads, and Super Admin user administration. |

## 5.2 Endpoint Mapping

| # | Method | Endpoint | Controller Handler | Validation | Access |
|---:|---|---|---|---|---|
| 1 | PATCH | `/profile-image` | `uploadProfileImage` | Multer upload; no Zod validation configured | `GUEST`, `SUPER_ADMIN`, `MANAGER`, `MEMBER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER` |
| 2 | PATCH | `/update-profile` | `updateProfile` | `UpdateUserProfileZodSchema` | `GUEST`, `SUPER_ADMIN`, `MANAGER`, `MEMBER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER` |
| 3 | GET | `/` | `getAllUsers` | No route validation configured | `SUPER_ADMIN` |
| 4 | GET | `/:userId` | `getSingleUser` | No route validation configured | `SUPER_ADMIN` |
| 5 | PATCH | `/:userId/status` | `updateUserStatus` | `UpdateUserStatusZodSchema` | `SUPER_ADMIN` |

## 5.3 Endpoint Responsibilities

| # | API | Responsibility |
|---:|---|---|
| 1 | Upload Profile Image | Accepts a profile image upload for the authenticated user. |
| 2 | Update Profile | Accepts updates to the authenticated user's profile. |
| 3 | Get All Users | Retrieves users for Super Admin administration. |
| 4 | Get Single User | Retrieves a specific user's information. |
| 5 | Update User Status | Updates the status of a specified user through the Super Admin route. |

## 5.4 Profile Image Upload

| Property | Details |
|---|---|
| Endpoint | `/api/v1/user/profile-image` |
| Method | `PATCH` |
| Middleware | `upload.single("profileImage")` |
| Multipart Field | `profileImage` |
| Controller | `UserController.uploadProfileImage` |

---

# 6. Team Management Module

## 6.1 Module Overview

| Property | Details |
|---|---|
| Module | Team Management |
| Base URL | `/api/v1/team` |
| Controller | `TeamController` |
| Validation | `TeamValidation` |
| Purpose | Manages organization teams, team membership, member roles, team deletion, and team overview information. |

## 6.2 Endpoint Mapping

| # | Method | Endpoint | Controller Handler | Validation | Route Authentication / Access |
|---:|---|---|---|---|---|
| 1 | POST | `/organizations/:organizationId/create-team` | `createTeam` | `createTeamSchema` | `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER` |
| 2 | GET | `/organizations/:organizationId/teams` | `getAllTeams` | `getAllTeamsSchema` | Authenticated |
| 3 | GET | `/:teamId` | `getTeamDetails` | `getTeamDetailsSchema` | Authenticated |
| 4 | GET | `/:teamId/members` | `getTeamMembers` | `getTeamMembersSchema` | Authenticated |
| 5 | POST | `/:teamId/members` | `addTeamMember` | `addTeamMemberSchema` | Authenticated |
| 6 | PATCH | `/:teamId/members/:memberId` | `updateTeamMember` | `updateTeamMemberSchema` | Authenticated |
| 7 | DELETE | `/:teamId` | `deleteTeam` | `deleteTeamValidationSchema` | `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 8 | DELETE | `/:teamId/members/:memberId` | `removeTeamMember` | `removeTeamMemberValidationSchema` | `MANAGER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 9 | GET | `/:teamId/overview` | `getTeamOverview` | `getTeamOverviewValidationSchema` | Authenticated |

## 6.3 Endpoint Responsibilities

| # | API | Responsibility |
|---:|---|---|
| 1 | Create Team | Creates a team within a specified organization. |
| 2 | Get All Teams | Retrieves teams belonging to an organization. |
| 3 | Get Team Details | Retrieves information about a specific team. |
| 4 | Get Team Members | Retrieves members belonging to a team. |
| 5 | Add Team Member | Adds a member to a team. |
| 6 | Update Team Member | Updates a team member record. Exact editable fields depend on the validation and service implementation. |
| 7 | Delete Team | Handles team deletion. The supplied route alone does not establish the deletion strategy; confirm it in the service implementation. |
| 8 | Remove Team Member | Removes a member's team membership. |
| 9 | Get Team Overview | Retrieves a combined overview of a team. Exact statistics and included relations depend on the service implementation. |

---

# 7. Project Management Module

## 7.1 Module Overview

| Property | Details |
|---|---|
| Module | Project Management |
| Base URL | `/api/v1/projects` |
| Controller | `ProjectController` |
| Validation | `ProjectValidation` |
| Purpose | Manages organization projects, project details, team assignments, project overview, and project statistics. |

## 7.2 Endpoint Mapping

| # | Method | Endpoint | Controller Handler | Validation | Route Authentication / Access |
|---:|---|---|---|---|---|
| 1 | GET | `/:projectId` | `getSingleProject` | `getSingleProjectValidationSchema` | `MANAGER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN`, `MEMBER` |
| 2 | PATCH | `/:projectId` | `updateProject` | `updateProjectValidationSchema` | `MANAGER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 3 | POST | `/:projectId/teams` | `assignTeamToProject` | `assignTeamValidationSchema` | `MANAGER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 4 | GET | `/:projectId/teams` | `getProjectTeams` | `getProjectTeamsValidationSchema` | Authenticated (`auth()` with no role arguments) |
| 5 | GET | `/:projectId/teams/:teamId` | `getSingleProjectTeam` | `getSingleProjectTeamValidationSchema` | `MANAGER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 6 | POST | `/:organizationId/projects` | `createProject` | `createProjectValidationSchema` | `MANAGER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 7 | GET | `/:organizationId/projects` | `getAllProjects` | `getAllProjectsValidationSchema` | `MANAGER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN`, `MEMBER` |
| 8 | DELETE | `/:projectId` | `deleteProject` | `deleteProjectValidationSchema` | `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 9 | GET | `/:projectId/overview` | `getProjectOverview` | `getProjectOverviewValidationSchema` | `MANAGER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN`, `MEMBER` |
| 10 | GET | `/:projectId/statistics` | `getProjectStatistics` | `getProjectStatisticsValidationSchema` | Authenticated (`auth()` with no role arguments) |

## 7.3 Endpoint Responsibilities

| # | API | Responsibility |
|---:|---|---|
| 1 | Get Single Project | Retrieves a specific project's information. |
| 2 | Update Project | Updates a specified project. |
| 3 | Assign Team to Project | Assigns a team to a project. |
| 4 | Get Project Teams | Retrieves teams assigned to a project. |
| 5 | Get Single Project Team | Retrieves a specific team assignment for a project. |
| 6 | Create Project | Creates a project under a specified organization. |
| 7 | Get All Projects | Retrieves projects belonging to an organization. |
| 8 | Delete Project | Handles deletion of a project. Confirm soft-delete behavior in the service implementation. |
| 9 | Get Project Overview | Retrieves a consolidated project overview. |
| 10 | Get Project Statistics | Retrieves project-related statistics. Exact metrics depend on the service implementation. |

## 7.4 Project-Team Relationship

| Component | Responsibility |
|---|---|
| Organization | Owns the project and teams. |
| Project | Represents a unit of organized work. |
| Team | Can be assigned to a project through the project-team relationship. |
| Project-Team Assignment | Connects a project with an assigned team. |

---

# 8. Task Management Module

## 8.1 Module Overview

| Property | Details |
|---|---|
| Module | Task Management |
| Base URL | `/api/v1/task-management` |
| Controller | `TaskManagementController` |
| Validation | `TaskManagementValidation` |
| Purpose | Creates, retrieves, updates, and deletes tasks, and provides a current-user task listing. |

## 8.2 Endpoint Mapping

| # | Method | Endpoint | Controller Handler | Validation | Route Authentication / Access |
|---:|---|---|---|---|---|
| 1 | POST | `/projects/:projectId/tasks` | `createTask` | `createTask` | `MANAGER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 2 | GET | `/projects/:projectId/tasks` | `getAllTasks` | `getAllTasks` | Authenticated |
| 3 | GET | `/tasks/:taskId` | `getSingleTask` | `getSingleTask` | Authenticated |
| 4 | PATCH | `/tasks/:taskId` | `updateTask` | `updateTask` | Authenticated |
| 5 | DELETE | `/tasks/:taskId` | `deleteTask` | `deleteTaskValidationSchema` | `MANAGER`, `ORGANIZATION_ADMIN`, `ORGANIZATION_OWNER`, `SUPER_ADMIN` |
| 6 | GET | `/my-tasks` | `getMyTasks` | `getMyTasks` | Authenticated |

## 8.3 Endpoint Responsibilities

| # | API | Responsibility |
|---:|---|---|
| 1 | Create Task | Creates a task under the project identified by `projectId`. |
| 2 | Get All Tasks | Retrieves tasks for the specified project. |
| 3 | Get Single Task | Retrieves one task by its task ID. |
| 4 | Update Task | Updates a task by its task ID. |
| 5 | Delete Task | Handles task deletion. Confirm deletion behavior in the service implementation. |
| 6 | Get My Tasks | Retrieves the authenticated user's task list. The exact membership and filtering rules are determined by the service implementation. |

## 8.4 Task Resource Relationship

| Resource | Relationship |
|---|---|
| Project | A task is created under a project. |
| Team | A task may be associated with a team according to the task data model and service rules. |
| User | The authenticated user interacts with task endpoints according to authorization rules. |

---

# 9. Authentication and Validation Notes

## 9.1 Authentication Middleware Usage

| Route Configuration | Meaning |
|---|---|
| No `auth()` middleware | No authentication middleware is configured at the route level. |
| `auth()` | Authentication middleware is applied without explicit role arguments in the route. |
| `auth(Role.SUPER_ADMIN)` | Route explicitly restricts access to the Super Admin role. |
| `auth(Role.X, Role.Y, ...)` | Route explicitly supplies the listed global roles to the authentication middleware. |

> Route-level role configuration does not replace service-level authorization. Controllers and services should also enforce resource ownership, organization membership, and resource-specific permissions where required.

## 9.2 Validation Middleware

Routes using `validateRequest(...)` pass a module-specific schema to the validation middleware.

| Module | Validation Object |
|---|---|
| Authentication | `AuthValidation` |
| Organization | `OrganizationValidations` |
| Super Admin | `SuperAdminValidation` |
| User Management | `UserValidations` |
| Team Management | `TeamValidation` |
| Project Management | `ProjectValidation` |
| Task Management | `TaskManagementValidation` |

---

# 10. Route Review Notes

The following items are visible directly from the supplied route files and should be checked before production release.

| # | Module | Observation | Recommended Review |
|---:|---|---|---|
| 1 | Organization | `PATCH /:organizationId` has its validation and controller commented out. | Implement or remove the incomplete route. |
| 2 | Organization | `PATCH /:organizationId/status` has its validation and controller commented out. | Implement or remove the incomplete route. |
| 3 | Organization | `DELETE /:organizationId` has its controller commented out. | Implement or remove the incomplete route. |
| 4 | Organization | `GET /` has its controller commented out. | Implement or remove the incomplete route. |
| 5 | Project | `GET /:projectId/teams` uses `auth()` without explicit route roles. | Verify resource-level authorization in the service. |
| 6 | Project | `GET /:projectId/statistics` uses `auth()` without explicit route roles. | Verify resource-level authorization in the service. |
| 7 | Team | Add and update member routes use `auth()` without explicit route roles. | Verify organization and team-level permission checks in the service. |
| 8 | User | Profile image route uses Multer but no Zod validation middleware. | Verify file type, file size, and upload error handling. |
| 9 | Authentication | `/refresh-token` does not use `auth()` at the route level. | Confirm that the refresh token is securely verified inside the controller/service. |
| 10 | Organization | Organization upload routes use `OrganizationFile` and `OrganizationImage` as multipart field names. | Ensure the frontend uses the exact field names. |

---

# 11. Documented Endpoint Summary

## 11.1 Endpoint Count by Module

| # | Module | Routes Found |
|---:|---|---:|
| 1 | Authentication | 9 |
| 2 | Organization | 17 |
| 3 | Super Admin | 7 |
| 4 | User Management | 5 |
| 5 | Team Management | 9 |
| 6 | Project Management | 10 |
| 7 | Task Management | 6 |
| | **Total Route Definitions** | **63** |

> The Organization module includes four route definitions whose controller handlers are currently commented out. Therefore, the number of configured route definitions is not the same as the number of fully implemented, working APIs.

## 11.2 Documentation Completion Status

| Documentation Item | Status |
|---|---|
| Route methods and paths | Documented from supplied route files |
| Controller handler names | Documented from supplied route files |
| Validation schema names | Documented where configured |
| Route-level authentication | Documented from supplied route files |
| Route-level role restrictions | Documented from supplied route files |
| Controller execution details | Pending controller source review |
| Service business logic | Pending service source review |
| Exact request body and query fields | Pending validation source review |
| Database operations | Pending service and Prisma source review |
| Exact success response structures | Pending controller and response helper review |
| Exact error messages and conditions | Pending controller/service review |

---

## Final Note

This document is the central API integration reference for the TeamOrbit backend.

It is intended to help frontend developers understand the available API endpoints, their controllers, validation schemas, authentication requirements, and module responsibilities.

For complete integration accuracy, the controller, service, validation, and Prisma implementations should be reviewed and documented alongside this route reference.
