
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

export const SubscriptionController = {
    createSubscription,
};
