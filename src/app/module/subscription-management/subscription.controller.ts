
import httpStatus from "http-status";
import { Request, Response } from "express";

import { catchAsync } from "../../utils/catchAsync";
import { RequestWithUser } from "../../middleware/checkAuth";
import { sendResponse } from "../../utils/sendResponse";

import { SubscriptionService } from "./subscription.service";
import { ICreateSubscription } from "./subscription.interface";

const createSubscription = catchAsync(
    async (req: Request, res: Response) => {
        const result = await SubscriptionService.createSubscription(
            req.params.organizationId as string,
            req.body as ICreateSubscription,
            req.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.CREATED,
            success: true,
            message: "Subscription created successfully. Awaiting payment.",
            data: result,
        });
    }
);

const getCurrentSubscription = catchAsync(
    async (req: Request, res: Response) => {
        const result = await SubscriptionService.getCurrentSubscription(
            req.params.organizationId as string,
            req.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: result
                ? "Current subscription retrieved successfully"
                : "No active subscription found",
            data: result,
        });
    }
);

const getSubscriptionHistory = catchAsync(
    async (req: Request, res: Response) => {
        const result = await SubscriptionService.getSubscriptionHistory(
            req.params.organizationId as string,
            req.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Subscription history retrieved successfully",
            data: result,
        });
    }
);

const cancelSubscription = catchAsync(
    async (req: Request, res: Response) => {
        const result = await SubscriptionService.cancelSubscription(
            req.params.subscriptionId as string,
            req.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Subscription cancellation scheduled successfully",
            data: result,
        });
    }
);

const resumeSubscription = catchAsync(
    async (req: Request, res: Response) => {
        const result = await SubscriptionService.resumeSubscription(
            req.params.subscriptionId as string,
            req.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Subscription resumed successfully",
            data: result,
        });
    }
);

const renewSubscription = catchAsync(
    async (req: Request, res: Response) => {
        const result = await SubscriptionService.renewSubscription(
            req.params.organizationId as string,
            req?.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.CREATED,
            success: true,
            message: "Subscription renewal initiated successfully",
            data: result,
        });
    }
);

export const SubscriptionController = {
    createSubscription,
    getCurrentSubscription,
    getSubscriptionHistory,
    cancelSubscription,
    resumeSubscription,
    renewSubscription,
};
