import httpStatus from "http-status";
import { OrganizationMemberRole, OrganizationMemberStatus, OrganizationStatus, Prisma, Role, SubscriptionStatus, TeamMemberStatus, TeamRole } from "../../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { IAddTeamMember, ICreateTeam, ITeamMemberQuery, ITeamQuery, IUpdateTeamMember } from "./team.interface";
import { RequestWithUser } from "../../middleware/checkAuth";
import { AppError } from "../../utils/AppError";
import { isAfter } from "date-fns";
import { checkOrganizationTeamLimit } from "../../utils/TeamLimitChechk.utils";
import { generateSlug } from "../../utils/Slug-generator";
import { checkOrganizationAdminPermission } from "../../utils/Role-Check.utlis";
import { AuditLogService } from "../audit-log/audit-log.service";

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
            httpStatus.FORBIDDEN,
            "Cannot create a team in an inactive organization."
        );
    }

    // check member
    await checkOrganizationAdminPermission(
        prisma,
        organizationId,
        user.userId,
        user.role
    )


    // TODO: Check organization-level permission here.

    // Check active subscription
    await checkOrganizationTeamLimit(
        prisma,
        organizationId
    );
    const slug = generateSlug(payload.name);

    if (!slug || slug === "-") {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Invalid team name for slug generation"
        );
    }

    const existingTeam = await prisma.team.findFirst({
        where: {
            organizationId,
            slug,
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
                slug,
                description: payload.description,
                createdBy: user.userId,
            },
        });

        // Activity log will be created here.
        await AuditLogService.createAuditLog(
            {
                actorId: user.userId,
                action: "TEAM_CREATED",
                entity: "TEAM",
                entityId: team.id,
                description: `Team "${team.name}" was created.`,
                metadata: {
                    organizationId,
                    teamName: team.name,
                    slug: team.slug,
                },
            },
            tx
        );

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

        await AuditLogService.createAuditLog(
            {
                actorId: user.userId,
                action: "TEAM_MEMBER_ADDED",
                entity: "TEAM_MEMBER",
                entityId: newMember.id,
                description: `A new member was added to team "${team.name}".`,
                metadata: {
                    teamId,
                    teamName: team.name,
                    organizationId: team.organizationId,
                    addedUserId: payload.userId,
                    teamRole: TeamRole.TEAM_MEMBER,
                },
            },
            tx
        );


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
                name: true,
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
            select: {
                id: true,
                userId: true,
                teamRole: true,
                status: true,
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


        const removedMember = await tx.teamMember.delete({
            where: {
                id: memberId,
            },
        });

        await AuditLogService.createAuditLog(
            {
                actorId: user.userId,
                action: "TEAM_MEMBER_REMOVED",
                entity: "TEAM_MEMBER",
                entityId: removedMember.id,
                description: `A member was removed from team "${team.name}".`,
                metadata: {
                    teamId,
                    teamName: team.name,
                    organizationId: team.organizationId,
                    removedUserId: teamMember.userId,
                    previousTeamRole: teamMember.teamRole,
                },
            },
            tx
        );

        return removedMember;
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
                name: true,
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
                    status: TeamMemberStatus.ACTIVE,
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

        await AuditLogService.createAuditLog(
            {
                actorId: user.userId,
                action: "TEAM_MEMBER_UPDATED",
                entity: "TEAM_MEMBER",
                entityId: updatedMember.id,
                description: `Membership of a member in team "${team.name}" was updated.`,
                metadata: {
                    teamId,
                    teamName: team.name,
                    organizationId: team.organizationId,
                    targetUserId: targetMember.userId,
                    changes: {
                        teamRole: {
                            previous: targetMember.teamRole,
                            new: updatedMember.teamRole,
                        },
                        status: {
                            previous: targetMember.status,
                            new: updatedMember.status,
                        },
                    },
                },
            },
            tx
        );

        return updatedMember;

    });
};

// delete team
const deleteTeam = async (
    teamId: string,
    user: RequestWithUser
) => {
    return await prisma.$transaction(async (tx) => {
        // Check team
        const team = await tx.team.findFirst({
            where: {
                id: teamId,
                deletedAt: null,
                organization: {
                    deletedAt: null,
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

        // Super admin bypass
        await checkOrganizationAdminPermission(
            prisma,
            team.organizationId,
            user.userId,
            user.role
        )


        // Check active tasks
        const activeTask = await tx.task.findFirst({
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
        const result = await tx.team.update({
            where: {
                id: teamId,
            },
            data: {
                deletedAt: new Date(),
                updatedBy: user.userId,
            },
        });

        // Audit Log
        await AuditLogService.createAuditLog(
            {
                actorId: user.userId,
                action: "TEAM_DELETED",
                entity: "TEAM",
                entityId: team.id,
                description: `Team "${team.name}" was deleted.`,
                metadata: {
                    teamId: team.id,
                    teamName: team.name,
                    organizationId: team.organizationId,
                },
            },
            tx
        );

        return result;
    });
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