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