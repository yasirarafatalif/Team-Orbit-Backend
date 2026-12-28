import { OrganizationMemberRole, OrganizationMemberStatus, OrganizationRequestStatus, OrganizationStatus } from "../../../generated/prisma/enums";

export interface ICreateOrganization {
  name: string;
  slug: string;
  description?: string;
}
export interface IAcceptOrganization {
  action: "APPROVED" | "REJECTED";
  rejectionReason?: string;
}

export interface ICreateOrganization {
  name: string;
  slug: string;
  description?: string;
  logoPublicId?: string;
  logoUrl?: string;
}

export interface IUpdateOrganization {
  name?: string;
  slug?: string;
  description?: string;
  logoPublicId?: string;
  logoUrl?: string;
}

export interface IOrganizationFilterRequest {
  searchTerm?: string;
  name?: string;
  slug?: string;
}

export interface IQuery {
  page?: string;
  limit?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  searchTerm?: string;
  status?: string
}

export interface IOrganizationResponse {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoPublicId: string;
  logoUrl: string;
  createdBy: string;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}


export interface IOrganizationRequestQuery {
  page?: string;
  limit?: string;
  searchTerm?: string;
  totalPage?: string,
  status?: OrganizationRequestStatus;
}


export interface ICreateOrganizationInvitation {
  email: string;
  organizationRole: "MEMBER" | "MANAGER";
}



export interface IOrganizationMemberQuery {
  page?: string;
  limit?: string;
  searchTerm?: string;
  organizationRole?: OrganizationMemberRole;
  status?: OrganizationMemberStatus;
  sortOrder?: "asc" | "desc";
}

export interface IGetPublicOrganizationsQuery {
  page?: number;
  limit?: number;
  search?: string;
}

export interface IUpdateOrganizationStatus {
  status: OrganizationStatus;
}

export interface IUpdateOrganization {
  name?: string;
  description?: string;
}