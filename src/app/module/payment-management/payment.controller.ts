import httpStatus from "http-status";
import { Request, Response } from "express";

import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { RequestWithUser } from "../../middleware/checkAuth";

import { PaymentService } from "./payment.service";
import { ICreatePayment } from "./payment.interface";

const createPayment = catchAsync(async (req: Request, res: Response) => {
    const result = await PaymentService.initPayment(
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

const successPayment = catchAsync(
    async (req: Request, res: Response) => {

        const result = await PaymentService.successPayment(
            req.body
        );

        res.status(httpStatus.OK).json({
            success: true,
            message: result.message,
            data: result,
        });
    }
);

const failPayment = catchAsync(
    async (req: Request, res: Response) => {
        const result = await PaymentService.failPayment(req.body);

        res.status(httpStatus.OK).json({
            success: true,
            message: "Payment failed.",
            data: result,
        });
    }
);

const cancelPayment = catchAsync(
    async (req: Request, res: Response) => {
        const result = await PaymentService.cancelPayment(req.body);

        res.status(httpStatus.OK).json({
            success: true,
            message: "Payment Canceled.",
            data: result,
        });
    }
);

// const ipnPayment = catchAsync(
//     async (req: Request, res: Response) => {
//         const result = await PaymentService.ipnPayment(req.body);

//         res.status(httpStatus.OK).json(result);
//     }
// );

export const PaymentController = {
    createPayment,
    successPayment,
    failPayment,
    cancelPayment,
};