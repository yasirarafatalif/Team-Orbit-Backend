import { OrganizationInvitationStatus, OrganizationMemberRole, OrganizationMemberStatus } from "../../../generated/prisma/enums";

export interface IInviteMember {
  email: string;
  organizationRole: "MEMBER" | "MANAGER";
}
export interface IRespondOrganizationInvitation {
  token: string;
  action: "ACCEPTED" | "DECLINED";
}

export interface IUpdateOrganizationMemberStatus {
  status?: OrganizationMemberStatus;
  organizationRole?: OrganizationMemberRole
}

export interface IOrganizationInvitationParams {
  organizationId: string;
  invitationId: string;
}

export interface IGetOrganizationInvitationsQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: OrganizationInvitationStatus;
}
export interface IMyInvitations {
    email: string;
}