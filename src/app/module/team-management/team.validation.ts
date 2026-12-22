import { z } from "zod";
import { TeamMemberStatus, TeamRole } from "../../../generated/prisma/enums";

const createTeamSchema = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),

    body: z.object({
        name: z
            .string()
            .trim()
            .min(2, "Team name must be at least 2 characters")
            .max(100, "Team name cannot exceed 100 characters"),

        slug: z
            .string()
            .trim()
            .min(2, "Slug must be at least 2 characters")
            .max(100, "Slug cannot exceed 100 characters"),

        description: z
            .string()
            .trim()
            .max(500, "Description cannot exceed 500 characters")
    }),
});


const getAllTeamsSchema = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),

    query: z.object({
        page: z.string().optional(),
        limit: z.string().optional(),

        searchTerm: z.string().optional(),

        sortBy: z
            .enum(["name", "createdAt"])
            .optional(),

        sortOrder: z
            .enum(["asc", "desc"])
            .optional(),
    }),
});

const getTeamDetailsSchema = z.object({
    params: z.object({
        teamId: z.string().uuid("Invalid team ID"),
    }),
});


const getTeamMembersSchema = z.object({
    params: z.object({
        teamId: z.string().uuid("Invalid team ID"),
    }),

    query: z.object({
        page: z.string().optional(),
        limit: z.string().optional(),

        searchTerm: z.string().optional(),

        teamRole: z
            .enum(TeamRole)
            .optional(),

        sortOrder: z
            .enum(["asc", "desc"])
            .optional(),
    }),
});

const addTeamMemberSchema = z.object({
    params: z.object({
        teamId: z.string().uuid("Invalid team ID"),
    }),
    body: z.object({
        userId: z.string().uuid("Invalid user ID"),
    }),
});

const updateTeamMemberSchema = z.object({
    params: z.object({
        teamId: z.string().uuid("Invalid team ID"),
        memberId: z.string().uuid("Invalid member ID"),
    }),

    body: z
        .object({
            teamRole: z.enum(["TEAM_LEAD", "TEAM_MEMBER"]).optional(),
            status: z.enum(TeamMemberStatus).optional(),
        })
});

const deleteTeamValidationSchema = z.object({
    params: z.object({
        teamId: z.string().uuid("Invalid team ID"),
    }),
})

const removeTeamMemberValidationSchema = z.object({
    params: z.object({
        teamId: z.string().uuid("Invalid team ID"),
        memberId: z.string().uuid("Invalid team member ID"),
    }),
})

const getTeamOverviewValidationSchema = z.object({
    params: z.object({
        teamId: z.string().uuid("Invalid team ID"),
    }),
})

export const TeamValidation = {
    createTeamSchema,
    getAllTeamsSchema,
    getTeamDetailsSchema,
    getTeamMembersSchema,
    addTeamMemberSchema,
    updateTeamMemberSchema,
    removeTeamMemberValidationSchema,
    deleteTeamValidationSchema,
    getTeamOverviewValidationSchema,
};