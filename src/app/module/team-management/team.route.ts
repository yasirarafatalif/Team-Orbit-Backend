import { Router } from "express";
import { TeamController } from "./team.controller";
import { TeamValidation } from "./team.validation";
import { validateRequest } from "../../middleware/validation";
import { auth } from "../../middleware/checkAuth";
import { Role } from "../../../generated/prisma/enums";

const router = Router();


// Create Team
router.post(
    "/organizations/:organizationId/create-team",
    auth(Role.ORGANIZATION_ADMIN, Role.ORGANIZATION_OWNER),
    validateRequest(TeamValidation.createTeamSchema),
    TeamController.createTeam
);

// Get All Teams
router.get(
    "/organizations/:organizationId/teams",
    auth(),
    validateRequest(TeamValidation.getAllTeamsSchema),
    TeamController.getAllTeams
);

// Get Team Details
router.get(
    "/:teamId",
    auth(),
    validateRequest(TeamValidation.getTeamDetailsSchema),
    TeamController.getTeamDetails
);

// Get Team Members
router.get(
    "/:teamId/members",
    auth(),
    validateRequest(TeamValidation.getTeamMembersSchema),
    TeamController.getTeamMembers
);

// Add Team Member
router.post(
    "/:teamId/members",
    auth(),
    validateRequest(TeamValidation.addTeamMemberSchema),
    TeamController.addTeamMember
);

// Update Team Member
router.patch(
    "/:teamId/members/:memberId",
    auth(),
    validateRequest(TeamValidation.updateTeamMemberSchema),
    TeamController.updateTeamMember
);

// Delete Team API
router.delete(
    "/:teamId",
    auth(
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN
    ),
    validateRequest(TeamValidation.deleteTeamValidationSchema),
    TeamController.deleteTeam
);

// Remove Team Member API
router.delete(
    "/:teamId/members/:memberId",
    auth(
        Role.MANAGER,
        Role.ORGANIZATION_ADMIN,
        Role.ORGANIZATION_OWNER,
        Role.SUPER_ADMIN
    ),
    validateRequest(TeamValidation.removeTeamMemberValidationSchema),
    TeamController.removeTeamMember
);

// Get Team Overview API
router.get(
    "/:teamId/overview",
    auth(),
    validateRequest(TeamValidation.getTeamOverviewValidationSchema),
    TeamController.getTeamOverview
);

export const TeamRoutes = router;