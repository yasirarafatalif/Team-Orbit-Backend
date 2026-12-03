import { OrganizationRequestStatus, OrganizationStatus } from "../../../generated/prisma/enums";


export interface IOrganizationRequestQuery {
  page?: string;
  limit?: string;
  searchTerm?: string;
  totalPage?: string,
  status?: OrganizationRequestStatus;
}
export interface IOrganizationQuery {
  page?: string;
  limit?: string;
  searchTerm?: string;
  totalPage?: string,
  slug?: string,
  status?: OrganizationStatus;
}
export interface IAcceptOrganization {
  action: OrganizationRequestStatus;
  rejectionReason?: string;
}

export interface IUpdateOrganizationStatus {
    status: OrganizationStatus;
}