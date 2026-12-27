import httpStatus from "http-status";
import { Request, Response } from "express";

import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { RequestWithUser } from "../../middleware/checkAuth";

import { PaymentService } from "./payment.service";
import { ICreatePayment } from "./payment.interface";

const initPayment = catchAsync(async (req: Request, res: Response) => {
    const result = await PaymentService.initPayment(
        req.params.subscriptionId as string,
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
        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: result.message,
            data: result,
        });

    }
);

const failPayment = catchAsync(
    async (req: Request, res: Response) => {
        const result = await PaymentService.failPayment(req.body);

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Payment failed.",
            data: result,
        });


    }
);

const cancelPayment = catchAsync(
    async (req: Request, res: Response) => {
        const result = await PaymentService.cancelPayment(req.body);

        sendResponse(res, {
            statusCode: httpStatus.OK,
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

const getPaymentHistory = async (
    req: Request,
    res: Response
) => {
    const result = await PaymentService.getPaymentHistory(
        req.params.organizationId as string,
        req.query,
        req?.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Payment history retrieved successfully",
        meta: result.meta,
        data: result.data,
    });
};

const getPaymentDetails = async (
    req: Request,
    res: Response
) => {
    const result = await PaymentService.getPaymentDetails(
        req.params.paymentId as string,
        req?.user as RequestWithUser
    );


    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Payment details retrieved successfully",
        data: result,
    });
};

export const PaymentController = {
    initPayment,
    successPayment,
    failPayment,
    cancelPayment,
    getPaymentHistory,
    getPaymentDetails,
};