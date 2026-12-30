import { OrganizationRequestStatus, OrganizationStatus, Role, UserStatus } from "../../../generated/prisma/enums";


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

export interface IUpdateUserStatus {
  status: UserStatus;
};


export interface IUpdateUserRole {
  role: Role;
};

export interface IGetUserOrganizationsQuery {
  page?: string;
  limit?: string;
};

export interface IGetUserPaymentsQuery {
  page?: string;
  limit?: string;
};


export interface IGetUserSubscriptionsQuery {
  page?: string;
  limit?: string;
};


export interface IGetAllSubscriptionsQuery {
  page?: string;
  limit?: string;
  search?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: string;
};


export interface IGetAllPaymentsQuery {
  page?: string;
  limit?: string;
  search?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: string;
};



export interface IGetAllRefundsQuery {
  page?: string;
  limit?: string;
  search?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: string;
};
export interface IGetAllAuditQuery {
  page?: string;
  limit?: string;
  search?: string;
  action?: string;
  entity?: string;
  actorId?: string;
  startDate?: string;
  endDate?: string;
};


export interface IAuditLogQuery {
  page?: string;
  limit?: string;
  search?: string;
  action?: string;
  entity?: string;
  actorId?: string;
  startDate?: string;
  endDate?: string;
};




