import { TeamMemberStatus, TeamRole } from "../../../generated/prisma/enums";

export interface ICreateTeam {
    name: string;
    slug: string;
    description: string;
}

export interface ICreateTeamParams {
    organizationId: string;
}

export interface ITeamQuery {
    page?: string;
    limit?: string;
    searchTerm?: string;
    sortBy?: "name" | "createdAt";
    sortOrder?: "asc" | "desc";
}

export interface ITeamMemberQuery {
    page?: string;
    limit?: string;
    searchTerm?: string;
    teamRole?: TeamRole;
    sortOrder?: "asc" | "desc";
}

export interface IAddTeamMember {
    userId: string;
}

export interface IUpdateTeamMember {
    teamRole?: TeamRole;
    status?: TeamMemberStatus;
}