
import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { ICreateAuditLog } from "./audit-log.interface";

type TransactionClient = Prisma.TransactionClient;

const createAuditLog = async (
    payload: ICreateAuditLog,
    tx?: TransactionClient
) => {
    const db = tx || prisma;

    return db.auditLog.create({
        data: {
            actorId: payload.actorId,
            action: payload.action,
            entity: payload.entity,
            entityId: payload.entityId,
            description: payload.description,
            metadata: payload.metadata
                ? JSON.parse(JSON.stringify(payload.metadata))
                : undefined,
            ipAddress: payload.ipAddress,
            userAgent: payload.userAgent,
        },
    });
};

export const AuditLogService = {
    createAuditLog,
};
