import { BillingCycle } from "../../../generated/prisma/enums";

export interface ICreatePlan {
    name: string;
    slug: string;
    description?: string;
    price: number;
    currency?: string;
    billingCycle: BillingCycle;
    maxMembers?: number | null;
    maxTeams?: number | null;
    maxProjects?: number | null;
    features?: Record<string, unknown>;
    sortOrder?: number;
}

export interface IUpdatePlan {
    name?: string;
    slug?: string;
    description?: string | null;
    price?: number;
    currency?: string;
    billingCycle?: BillingCycle;
    maxMembers?: number | null;
    maxTeams?: number | null;
    maxProjects?: number | null;
    features?: Record<string, unknown> | null;
    isActive?: boolean;
    sortOrder?: number;
}