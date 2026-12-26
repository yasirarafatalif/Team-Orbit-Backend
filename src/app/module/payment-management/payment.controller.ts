import httpStatus from "http-status";
import { Request, Response } from "express";

import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { RequestWithUser } from "../../middleware/checkAuth";

import { PaymentService } from "./payment.service";
import { ICreatePayment } from "./payment.interface";

const createPayment = catchAsync(async (req: Request, res: Response) => {
    const result = await PaymentService.createPayment(
        req.params.subscriptionId as string,
        // req.body as ICreatePayment,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.CREATED,
        success: true,
        message: "Payment created successfully",
        data: result,
    });
});

export const PaymentController = {
    createPayment,
};