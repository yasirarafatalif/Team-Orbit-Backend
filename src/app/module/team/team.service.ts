import httpStatus from "http-status";
import { OrganizationMemberRole, Prisma, TeamRole } from "../../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { ICreateTeam, ITeamMemberQuery, ITeamQuery } from "./team.interface";
import { RequestWithUser } from "../../middleware/checkAuth";
import { AppError } from "../../utils/AppError";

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

    const existingTeam = await prisma.team.findFirst({
        where: {
            organizationId,
            slug: payload.slug,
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
                slug: payload.slug,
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
        // according to your TeamMember schema.

        return team;
    });

    return result;
};



const getAllTeams = async (
    organizationId: string,
    query: ITeamQuery,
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
                deletedAt: true
            }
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
    // user: RequestWithUser
) => {
    //  Find Team
    const team = await prisma.team.findFirst({
        where: {
            id: teamId,
            deletedAt: null,
            organization: {
                deletedAt: null,
            },
        },
        omit: {
            deletedAt: true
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

    // Get creator details separately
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

    // Get updater details separately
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

    // Check organization membership
    // const membership = await prisma.organizationMember.findFirst({
    //     where: {
    //         organizationId: team.organizationId,
    //         userId: user.userId,
    //     },
    // });

    // if (!membership) {
    //     throw new AppError(
    //         httpStatus.FORBIDDEN,
    //         "You are not a member of this organization"
    //     );
    // }

    return {
        ...team,
        creator,
        updater,
    };

};


const getTeamMembers = async (
    teamId: string,
    query: ITeamMemberQuery,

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

    // 1. Check Team
    const team = await prisma.team.findFirst({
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

    // 3. Search and Filter Conditions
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

    // 4. Get Members and Count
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

export const TeamService = {
    createTeam,
    getAllTeams,
    getTeamDetails,
    getTeamMembers
};