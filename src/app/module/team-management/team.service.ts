import httpStatus from "http-status";
import { OrganizationMemberRole, OrganizationMemberStatus, OrganizationStatus, Prisma, Role, SubscriptionStatus, TeamMemberStatus, TeamRole } from "../../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { IAddTeamMember, ICreateTeam, ITeamMemberQuery, ITeamQuery, IUpdateTeamMember } from "./team.interface";
import { RequestWithUser } from "../../middleware/checkAuth";
import { AppError } from "../../utils/AppError";
import { isAfter } from "date-fns";
import { checkOrganizationTeamLimit } from "../../utils/team.utils";

const createTeam = async (
    organizationId: string,
    payload: ICreateTeam,
    user: RequestWithUser
) => {
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }
    if (organization.status !== OrganizationStatus.ACTIVE) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization was not active."
        );
    }

    const membership = await prisma.organizationMember.findFirst({
        where: {
            organizationId,
            userId: user.userId,
        },
    });

    if (!membership) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "You are not a member of this organization"
        );
    }
    if (membership.status !== OrganizationMemberStatus.ACTIVE) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "You are not active for this organization"
        );
    }
    if (
        membership.organizationRole !== OrganizationMemberRole.ORGANIZATION_ADMIN &&
        membership.organizationRole !== OrganizationMemberRole.ORGANIZATION_OWNER
    ) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "You are not a member of this organization"
        );
    }



    // TODO: Check organization-level permission here.
    // Only permitted organization members can create teams.

    // Check active subscription
    await checkOrganizationTeamLimit(
        prisma,
        organizationId
    );
    const generateSlug = payload.name.toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    if (!generateSlug) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Invalid team name for slug generation"
        );
    }

    const existingTeam = await prisma.team.findFirst({
        where: {
            organizationId,
            slug: generateSlug,
            deletedAt: null,
        },
    });

    if (existingTeam) {
        throw new AppError(
            httpStatus.CONFLICT,
            "A team with this slug already exists"
        );
    }

    const result = await prisma.$transaction(async (tx) => {
        const team = await tx.team.create({
            data: {
                organizationId,
                name: payload.name,
                slug: generateSlug,
                description: payload.description,
                createdBy: user.userId,
            },
        });

        // Activity log will be created here.
        // Team creator membership will also be created here

        await tx.teamMember.create({
            data: {
                teamId: team.id,
                userId: user.userId,
                teamRole: TeamRole.TEAM_ADMIN,
            },
        });


        return team;
    });

    return result;
};

const getAllTeams = async (
    organizationId: string,
    query: ITeamQuery,
    user: RequestWithUser
) => {
    // Pagination
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const searchTerm = query.searchTerm?.trim();
    const sortBy = query.sortBy || "createdAt";
    const sortOrder = query.sortOrder || "desc";

    // Check organization
    const organization = await prisma.organization.findFirst({
        where: {
            id: organizationId,
            deletedAt: null,
            status: OrganizationStatus.ACTIVE,
        },
        select: {
            id: true,
        },
    });

    if (!organization) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Organization not found"
        );
    }

    // Check organization membership
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
            select: {
                id: true,
            },
        });

        if (!membership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You do not have access to this organization's teams"
            );
        }
    }

    // Search conditions
    const whereConditions: Prisma.TeamWhereInput = {
        organizationId,
        deletedAt: null,

        ...(searchTerm && {
            OR: [
                {
                    name: {
                        contains: searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    description: {
                        contains: searchTerm,
                        mode: "insensitive",
                    },
                },
            ],
        }),
    };

    // Get teams and count
    const [teams, total] = await prisma.$transaction([
        prisma.team.findMany({
            where: whereConditions,
            skip,
            take: limit,
            orderBy: {
                [sortBy]: sortOrder,
            },
            omit: {
                deletedAt: true,
            },
        }),

        prisma.team.count({
            where: whereConditions,
        }),
    ]);

    return {
        meta: {
            page,
            limit,
            total,
            totalPage: Math.ceil(total / limit),
        },
        data: teams,
    };
};

const getTeamDetails = async (
    teamId: string,
    user: RequestWithUser
) => {
    // Find active Team and Organization
    const team = await prisma.team.findFirst({
        where: {
            id: teamId,
            deletedAt: null,
            organization: {
                deletedAt: null,
                status: OrganizationStatus.ACTIVE,
            },
        },
        omit: {
            deletedAt: true,
        },
        include: {
            organization: {
                select: {
                    id: true,
                    name: true,
                    slug: true,
                },
            },

            members: {
                orderBy: {
                    joinedAt: "asc",
                },
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                            imageUrl: true,
                        },
                    },
                },
            },

            _count: {
                select: {
                    members: true,
                },
            },
        },
    });

    if (!team) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Team not found"
        );
    }

    // Check Organization Membership
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId: team.organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You do not have access to this team"
            );
        }
    }

    // Get Creator Details
    const creator = team.createdBy
        ? await prisma.user.findUnique({
            where: {
                id: team.createdBy,
            },
            select: {
                id: true,
                name: true,
                email: true,
                imageUrl: true,
            },
        })
        : null;

    // Get Updater Details
    const updater = team.updatedBy
        ? await prisma.user.findUnique({
            where: {
                id: team.updatedBy,
            },
            select: {
                id: true,
                name: true,
                email: true,
                imageUrl: true,
            },
        })
        : null;

    return {
        ...team,
        creator,
        updater,
    };
};

const getTeamMembers = async (
    teamId: string,
    query: ITeamMemberQuery,
    user: RequestWithUser
) => {
    // Pagination
    const page = Math.max(1, Number(query.page) || 1);

    const limit = Math.min(
        100,
        Math.max(1, Number(query.limit) || 10)
    );

    const skip = (page - 1) * limit;

    const searchTerm = query.searchTerm?.trim();

    const sortOrder = query.sortOrder || "asc";

    // Find Active Team and Organization
    const team = await prisma.team.findFirst({
        where: {
            id: teamId,
            deletedAt: null,
            organization: {
                deletedAt: null,
                status: OrganizationStatus.ACTIVE,
            },
        },
        select: {
            id: true,
            name: true,
            organizationId: true,
        },
    });

    if (!team) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Team not found"
        );
    }

    // Check Organization Membership
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId: team.organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You do not have access to this team"
            );
        }
    }

    // Search and Filter Conditions
    const whereConditions: Prisma.TeamMemberWhereInput = {
        teamId,

        ...(query.teamRole && {
            teamRole: query.teamRole,
        }),

        ...(searchTerm && {
            user: {
                OR: [
                    {
                        name: {
                            contains: searchTerm,
                            mode: "insensitive",
                        },
                    },
                    {
                        email: {
                            contains: searchTerm,
                            mode: "insensitive",
                        },
                    },
                ],
            },
        }),
    };

    // Get Members and Count
    const [members, total] = await prisma.$transaction([
        prisma.teamMember.findMany({
            where: whereConditions,
            skip,
            take: limit,

            orderBy: {
                joinedAt: sortOrder,
            },

            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        imageUrl: true,
                    },
                },
            },
        }),

        prisma.teamMember.count({
            where: whereConditions,
        }),
    ]);

    return {
        team: {
            id: team.id,
            name: team.name,
        },

        meta: {
            page,
            limit,
            total,
            totalPage: Math.ceil(total / limit),
        },

        data: members,
    };
};

// team members add here
const addTeamMember = async (
    teamId: string,
    payload: IAddTeamMember,
    user: RequestWithUser
) => {
    return await prisma.$transaction(async (tx) => {
        // Check team
        const team = await tx.team.findFirst({
            where: {
                id: teamId,
                deletedAt: null,
            },
            select: {
                id: true,
                name: true,
                organizationId: true,
                organization: {
                    select: {
                        id: true,
                        status: true,
                        deletedAt: true,
                    },
                },
            },
        });

        if (
            !team ||
            team.organization.deletedAt ||
            team.organization.status !== OrganizationStatus.ACTIVE
        ) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Team or organization not found."
            );
        }

        //  Check target user is an active organization member
        const targetMembership = await tx.organizationMember.findUnique({
            where: {
                organizationId_userId: {
                    organizationId: team.organizationId,
                    userId: payload.userId,
                },
            },
            select: {
                id: true,
                status: true,
                user: {
                    select: {
                        id: true,
                        isDeleted: true,
                    },
                },
            },
        });

        if (!targetMembership || targetMembership.user.isDeleted) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "User is not a member of this organization."
            );
        }

        if (targetMembership.status !== OrganizationMemberStatus.ACTIVE) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "This user's organization membership is suspended."
            );
        }

        // Check requester permission
        if (user.role !== Role.SUPER_ADMIN) {
            const requesterMembership = await tx.organizationMember.findUnique({
                where: {
                    organizationId_userId: {
                        organizationId: team.organizationId,
                        userId: user.userId,
                    },
                },
                select: {
                    organizationRole: true,
                    status: true,
                },
            });

            if (!requesterMembership) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You are not a member of this organization."
                );
            }

            if (
                requesterMembership.status !== OrganizationMemberStatus.ACTIVE
            ) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "Your organization membership is suspended."
                );
            }

            const organizationManagerRoles: OrganizationMemberRole[] = [
                OrganizationMemberRole.ORGANIZATION_OWNER,
                OrganizationMemberRole.ORGANIZATION_ADMIN,
                OrganizationMemberRole.MANAGER,
            ];
            const isOrganizationManager = organizationManagerRoles.includes(
                requesterMembership.organizationRole
            );

            const requesterTeamMembership = await tx.teamMember.findUnique({
                where: {
                    teamId_userId: {
                        teamId,
                        userId: user.userId,
                    },
                },
                select: {
                    teamRole: true,
                },
            });

            const isTeamAdmin =
                requesterTeamMembership?.teamRole === TeamRole.TEAM_ADMIN;

            const isTeamLead =
                requesterTeamMembership?.teamRole === TeamRole.TEAM_LEAD;

            if (!isOrganizationManager && !isTeamAdmin && !isTeamLead) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You do not have permission to add team members."
                );
            }
        }

        //  Check duplicate member
        const existingMember = await tx.teamMember.findUnique({
            where: {
                teamId_userId: {
                    teamId,
                    userId: payload.userId,
                },
            },
        });

        if (existingMember) {
            throw new AppError(
                httpStatus.CONFLICT,
                "This user is already a member of this team."
            );
        }

        //  Create team member
        const newMember = await tx.teamMember.create({
            data: {
                teamId,
                userId: payload.userId,
                teamRole: TeamRole.TEAM_MEMBER,
            },
            select: {
                id: true,
                teamId: true,
                userId: true,
                teamRole: true,
                joinedAt: true,
                createdAt: true,
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        imageUrl: true,
                    },
                },
            },
        });

        return newMember;
    });
};

// Remove Team Member
const removeTeamMember = async (
    teamId: string,
    memberId: string,
    user: RequestWithUser
) => {
    return await prisma.$transaction(async (tx) => {
        // Check Team and Organization
        const team = await tx.team.findFirst({
            where: {
                id: teamId,
                deletedAt: null,
                organization: {
                    deletedAt: null,
                    status: OrganizationStatus.ACTIVE,
                },
            },
            select: {
                id: true,
                organizationId: true,
            },
        });

        if (!team) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Team not found or inactive."
            );
        }

        // Find Target Member
        const teamMember = await tx.teamMember.findFirst({
            where: {
                id: memberId,
                teamId,
            },
        });

        if (!teamMember) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Team member not found."
            );
        }

        // Check Requester Permission
        const isSuperAdmin = user.role === Role.SUPER_ADMIN;

        let requesterRole: OrganizationMemberRole | null = null;
        let requesterTeamRole: TeamRole | null = null;

        if (!isSuperAdmin) {
            const organizationMember =
                await tx.organizationMember.findUnique({
                    where: {
                        organizationId_userId: {
                            organizationId: team.organizationId,
                            userId: user.userId,
                        },
                    },
                    select: {
                        organizationRole: true,
                        status: true,
                    },
                });

            if (
                !organizationMember ||
                organizationMember.status !==
                OrganizationMemberStatus.ACTIVE
            ) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You are not an active member of this organization."
                );
            }

            requesterRole = organizationMember.organizationRole;

            const requesterTeamMember =
                await tx.teamMember.findUnique({
                    where: {
                        teamId_userId: {
                            teamId,
                            userId: user.userId,
                        },
                    },
                    select: {
                        teamRole: true,
                        status: true,
                    },
                });

            if (
                requesterTeamMember?.status === TeamMemberStatus.ACTIVE
            ) {
                requesterTeamRole = requesterTeamMember.teamRole;
            }
        }

        // Permission Rules
        const organizationManagerRoles: OrganizationMemberRole[] = [
            OrganizationMemberRole.ORGANIZATION_OWNER,
            OrganizationMemberRole.ORGANIZATION_ADMIN,
            OrganizationMemberRole.MANAGER,
        ];
        const isOrganizationManager = organizationManagerRoles.includes(
            requesterRole as OrganizationMemberRole
        );

        const isTeamAdmin =
            requesterTeamRole === TeamRole.TEAM_ADMIN;

        const isTeamLead =
            requesterTeamRole === TeamRole.TEAM_LEAD;

        if (
            !isSuperAdmin &&
            !isOrganizationManager &&
            !isTeamAdmin &&
            !isTeamLead
        ) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You do not have permission to remove team members."
            );
        }

        // Protect Last Team Admin / Team Lead
        if (
            teamMember.status === TeamMemberStatus.ACTIVE &&
            (
                teamMember.teamRole === TeamRole.TEAM_ADMIN ||
                teamMember.teamRole === TeamRole.TEAM_LEAD
            )
        ) {
            const remainingMembers = await tx.teamMember.count({
                where: {
                    teamId,
                    status: TeamMemberStatus.ACTIVE,
                    teamRole: teamMember.teamRole,
                    id: {
                        not: memberId,
                    },
                },
            });

            if (remainingMembers === 0) {
                throw new AppError(
                    httpStatus.BAD_REQUEST,
                    `A team must have at least one active ${teamMember.teamRole}.`
                );
            }
        }

        // Remove Member
        return await tx.teamMember.delete({
            where: {
                id: memberId,
            },
        });
    });
};

// Update Team Member
const updateTeamMember = async (
    teamId: string,
    memberId: string,
    payload: IUpdateTeamMember,
    user: RequestWithUser
) => {
    return await prisma.$transaction(async (tx) => {
        //  Check team
        const team = await tx.team.findFirst({
            where: {
                id: teamId,
                deletedAt: null,
                organization: {
                    deletedAt: null,
                    status: OrganizationStatus.ACTIVE,
                },
            },
            select: {
                id: true,
                organizationId: true,
            },
        });

        if (!team) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Team not found or inactive."
            );
        }

        //  Find target member
        const targetMember = await tx.teamMember.findFirst({
            where: {
                id: memberId,
                teamId,
            },
            select: {
                id: true,
                userId: true,
                teamRole: true,
                status: true,
            },
        });

        if (!targetMember) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Team member not found."
            );
        }

        //  Prevent self update
        if (targetMember.userId === user.userId) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You cannot update your own team membership."
            );
        }

        // Check requester permission
        const isSuperAdmin = user.role === Role.SUPER_ADMIN;

        let requesterRole: OrganizationMemberRole | null = null;
        let isTeamLead = false;

        if (!isSuperAdmin) {
            const requesterMembership =
                await tx.organizationMember.findUnique({
                    where: {
                        organizationId_userId: {
                            organizationId: team.organizationId,
                            userId: user.userId,
                        },
                    },
                    select: {
                        organizationRole: true,
                        status: true,
                    },
                });

            if (!requesterMembership) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "You are not a member of this organization."
                );
            }

            if (
                requesterMembership.status !== OrganizationMemberStatus.ACTIVE
            ) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "Your organization membership is suspended."
                );
            }

            requesterRole = requesterMembership.organizationRole;

            const requesterTeamMembership =
                await tx.teamMember.findUnique({
                    where: {
                        teamId_userId: {
                            teamId,
                            userId: user.userId,
                        },
                    },
                    select: {
                        teamRole: true,
                    },
                });

            isTeamLead =
                requesterTeamMembership?.teamRole === TeamRole.TEAM_LEAD;
        }

        //  Permission rules
        const isOrganizationManager =
            requesterRole === OrganizationMemberRole.ORGANIZATION_OWNER ||
            requesterRole === OrganizationMemberRole.ORGANIZATION_ADMIN ||
            requesterRole === OrganizationMemberRole.MANAGER;

        if (!isSuperAdmin && !isOrganizationManager && !isTeamLead) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You do not have permission to update this team member."
            );
        }

        // Team Lead can update status only
        if (
            !isSuperAdmin &&
            !isOrganizationManager &&
            isTeamLead &&
            payload.teamRole !== undefined
        ) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Team Leads cannot change team roles."
            );
        }

        //  Protect last Team Lead
        if (
            targetMember.teamRole === TeamRole.TEAM_LEAD &&
            payload.teamRole === TeamRole.TEAM_MEMBER
        ) {
            const totalTeamLeads = await tx.teamMember.count({
                where: {
                    teamId,
                    teamRole: TeamRole.TEAM_LEAD,
                },
            });

            if (totalTeamLeads <= 1) {
                throw new AppError(
                    httpStatus.BAD_REQUEST,
                    "A team must have at least one Team Lead."
                );
            }
        }

        //  Prepare update data
        const updateData: {
            teamRole?: TeamRole;
            status?: TeamMemberStatus;
        } = {};

        if (payload.teamRole !== undefined) {
            updateData.teamRole = payload.teamRole;
        }

        if (payload.status !== undefined) {
            updateData.status = payload.status;
        }

        //  Update member
        const updatedMember = await tx.teamMember.update({
            where: {
                id: targetMember.id,
            },
            data: updateData,
            select: {
                id: true,
                teamId: true,
                userId: true,
                teamRole: true,
                status: true,
                joinedAt: true,
                updatedAt: true,
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        imageUrl: true,
                    },
                },
            },
        });

        return updatedMember;
    });
};

// delete team
const deleteTeam = async (
    teamId: string,
    user: RequestWithUser
) => {
    // Check team
    const team = await prisma.team.findFirst({
        where: {
            id: teamId,
            deletedAt: null,
            organization: {
                deletedAt: null,
            },
        },
    });

    if (!team) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Team not found"
        );
    }

    //  Super admin bypass
    if (user.role !== Role.SUPER_ADMIN) {
        //  Check organization membership
        const member = await prisma.organizationMember.findFirst({
            where: {
                organizationId: team.organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!member) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not a member of this organization"
            );
        }

        //  Check permission
        const allowedRoles: OrganizationMemberRole[] = [
            OrganizationMemberRole.ORGANIZATION_OWNER,
            OrganizationMemberRole.ORGANIZATION_ADMIN,
        ];

        if (!allowedRoles.includes(member.organizationRole)) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You do not have permission to delete this team"
            );
        }
    }

    //  Check active tasks
    const activeTask = await prisma.task.findFirst({
        where: {
            teamId,
            deletedAt: null,
        },
        select: {
            id: true,
        },
    });

    if (activeTask) {
        throw new AppError(
            httpStatus.CONFLICT,
            "This team has active tasks. Please reassign or delete those tasks first."
        );
    }

    // Soft delete team
    const result = await prisma.team.update({
        where: {
            id: teamId,
        },
        data: {
            deletedAt: new Date(),
            updatedBy: user.userId,
        },
    });

    return result;
};

// team overview statistics
const getTeamOverview = async (
    teamId: string,
    user: RequestWithUser
) => {
    //  Check team
    const team = await prisma.team.findFirst({
        where: {
            id: teamId,
            deletedAt: null,
        },
        include: {
            organization: {
                select: {
                    id: true,
                    name: true,
                    slug: true,
                },
            },
            members: {
                include: {
                    user: true,
                },
                orderBy: {
                    joinedAt: "asc",
                },
            },
            projectAssignments: {
                where: {
                    project: {
                        deletedAt: null,
                    },
                },
                include: {
                    project: true,
                },
            },
        },
    });

    if (!team) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Team not found"
        );
    }

    //  Check organization membership
    if (user.role !== Role.SUPER_ADMIN) {
        const organizationMember = await prisma.organizationMember.findFirst({
            where: {
                organizationId: team.organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!organizationMember) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You do not have access to this team"
            );
        }
    }

    //  Get task statistics
    const taskStatistics = await prisma.task.groupBy({
        by: ["status"],
        where: {
            teamId,
            deletedAt: null,
        },
        _count: {
            _all: true,
        },
    });

    // Calculate total tasks
    const totalTasks = taskStatistics.reduce(
        (total, item) => total + item._count._all,
        0
    );

    // Calculate completed tasks
    const completedTasks =
        taskStatistics.find(
            (item) => String(item.status) === "COMPLETED"
        )?._count._all ?? 0;

    //  Calculate completion percentage
    const completionPercentage =
        totalTasks > 0
            ? Number(((completedTasks / totalTasks) * 100).toFixed(2))
            : 0;

    // Prepare overview response
    return {
        team: {
            id: team.id,
            name: team.name,
            slug: team.slug,
            description: team.description,
            organization: team.organization,
            createdAt: team.createdAt,
            updatedAt: team.updatedAt,
        },

        members: team.members,

        projects: team.projectAssignments.map(
            (assignment) => assignment.project
        ),

        statistics: {
            totalMembers: team.members.length,
            totalProjects: team.projectAssignments.length,
            totalTasks,
            completedTasks,
            completionPercentage,
            tasksByStatus: taskStatistics.map((item) => ({
                status: item.status,
                count: item._count._all,
            })),
        },
    };
};

export const TeamService = {
    createTeam,
    getAllTeams,
    getTeamDetails,
    getTeamMembers,
    addTeamMember,
    updateTeamMember,
    deleteTeam,
    removeTeamMember,
    getTeamOverview,
};