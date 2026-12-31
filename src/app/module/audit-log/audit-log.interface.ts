
export interface ICreateAuditLog {
    actorId?: string;
    action: string;
    entity: string;
    entityId?: string;
    description?: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
};

export interface IAuditLogQuery {
    page?: number;
    limit?: number;
    search?: string;
    action?: string;
    entity?: string;
    startDate?: string;
    endDate?: string;
};
