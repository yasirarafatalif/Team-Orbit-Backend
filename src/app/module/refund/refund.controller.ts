
import { Request, Response } from "express";
import httpStatus from "http-status";

import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { RequestWithUser } from "../../middleware/checkAuth";
import { RefundService } from "./refund.service";

const createRefund = catchAsync(
    async (req: Request, res: Response) => {
        
        const result = await RefundService.createRefund(
            req.params.paymentId as string,
            req.body,
            req.user as RequestWithUser,
        );

        sendResponse(res, {
            statusCode: httpStatus.CREATED,
            success: true,
            message: result.message,
            data: result.data,
        });
    },
);

const getPaymentRefunds = catchAsync(
    async (req: Request, res: Response) => {
        const result = await RefundService.getPaymentRefunds(
            req.params.paymentId as string,
            req.user as RequestWithUser,
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Payment refunds retrieved successfully",
            data: result,
        });
    },
);

const getRefundDetails = catchAsync(
    async (req: Request, res: Response) => {
        const result = await RefundService.getRefundDetails(
            req.params.refundId as string,
            req.user as RequestWithUser,
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Refund details retrieved successfully",
            data: result,
        });
    },
);

const checkRefundStatus = catchAsync(
    async (req: Request, res: Response) => {
        const result = await RefundService.checkRefundStatus(
            req.params.refundId as string,
            req.user as RequestWithUser,
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: result.message,
            data: result.data,
        });
    },
);

export const RefundController = {
    createRefund,
    getPaymentRefunds,
    getRefundDetails,
    checkRefundStatus,
};
