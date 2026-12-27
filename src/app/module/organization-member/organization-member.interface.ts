import { OrganizationMemberRole, OrganizationMemberStatus } from "../../../generated/prisma/enums";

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
