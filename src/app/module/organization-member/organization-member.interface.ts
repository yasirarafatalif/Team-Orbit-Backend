export interface IInviteMember {
  email: string;
  organizationRole: "MEMBER" | "MANAGER";
}
export interface IRespondOrganizationInvitation {
  token: string;
  action: "ACCEPTED" | "DECLINED";
}