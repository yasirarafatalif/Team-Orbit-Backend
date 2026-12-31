import  httpStatus  from 'http-status';
import { Prisma, Role } from "../../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import { IAuditLogQuery, ICreateAuditLog } from "./audit-log.interface";
import { RequestWithUser } from '../../middleware/checkAuth';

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

// Get all audit logs
const getAllAuditLogs = async (
    query: IAuditLogQuery,
    user: RequestWithUser
) => {
    const {
        page = 1,
        limit = 10,
        search,
        action,
        entity,
        startDate,
        endDate,
    } = query;

    const skip = (page - 1) * limit;

    const isSuperAdmin = user.role === Role.SUPER_ADMIN;

    const where: Prisma.AuditLogWhereInput = {
        // Normal user can only see own logs
        ...(isSuperAdmin ? {} : { actorId: user.userId }),

        ...(action && {
            action: action as never,
        }),

        ...(entity && {
            entity: entity as never,
        }),

        ...(search && {
            OR: [
                {
                    description: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
                {
                    action: {
                        contains: search,
                        mode: "insensitive",
                    } as never,
                },
                {
                    entity: {
                        contains: search,
                        mode: "insensitive",
                    } as never,
                },
                {
                    entityId: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
            ],
        }),

        ...(startDate || endDate
            ? {
                createdAt: {
                    ...(startDate && {
                        gte: new Date(startDate),
                    }),
                    ...(endDate && {
                        lte: new Date(endDate),
                    }),
                },
            }
            : {}),
    };

    const [logs, total] = await prisma.$transaction([
        prisma.auditLog.findMany({
            where,
            skip,
            take: limit,
            orderBy: {
                createdAt: "desc",
            },
        }),
        prisma.auditLog.count({
            where,
        }),
    ]);

    return {
        meta: {
            page,
            limit,
            total,
            totalPage: Math.ceil(total / limit),
        },
        data: logs,
    };
};

// Get single audit log
const getAuditLogById = async (
    auditLogId: string,
    user: RequestWithUser
) => {
    const auditLog = await prisma.auditLog.findUnique({
        where: {
            id: auditLogId,
        },
    });

    if (!auditLog) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Audit log not found."
        );
    }

    const isSuperAdmin = user.role === Role.SUPER_ADMIN;

    if (!isSuperAdmin && auditLog.actorId !== user.userId) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "You are not allowed to access this audit log."
        );
    }

    return auditLog;
};

export const AuditLogService = {
    createAuditLog,
    getAllAuditLogs,
    getAuditLogById,
};