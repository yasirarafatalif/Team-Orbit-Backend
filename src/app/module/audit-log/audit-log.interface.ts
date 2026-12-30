
export interface ICreateAuditLog {
    actorId?: string;
    action: string;
    entity: string;
    entityId?: string;
    description?: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
}
