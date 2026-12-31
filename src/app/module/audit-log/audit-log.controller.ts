
import httpStatus from "http-status";
import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { RequestWithUser } from "../../middleware/checkAuth";
import { AuditLogService } from "./audit-log.service";
import { IAuditLogQuery } from "./audit-log.interface";

const getAllAuditLogs = catchAsync(
    async (req: Request, res: Response) => {
        const result = await AuditLogService.getAllAuditLogs(
            req.query as unknown as IAuditLogQuery,
            req.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Audit logs retrieved successfully.",
            meta: {
                page: result.meta.page,
                limit: result.meta.limit,
                total: result.meta.total,
                totalPages: result.meta.totalPage,
            },
            data: result.data,
        });
    }
);

const getAuditLogById = catchAsync(
    async (req: Request, res: Response) => {
        const result = await AuditLogService.getAuditLogById(
            req.params.auditLogId as string,
            req.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Audit log retrieved successfully.",
            data: result,
        });
    }
);

export const AuditLogController = {
    getAllAuditLogs,
    getAuditLogById,
};
