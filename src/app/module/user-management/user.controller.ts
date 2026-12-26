import httpStatus from "http-status";
import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { UserServices } from "./user.service";
import { AppError } from "../../utils/AppError";

const uploadProfileImage = catchAsync(async (req: Request, res: Response) => {
    if (!req.file) {
        throw new AppError(httpStatus.BAD_REQUEST, "File not found.");
    }
    const userId = req.user?.userId;
    const result = await UserServices.uploadProfileImage(
        req.file?.buffer,
        userId!,
    );
    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Image Upload Successfully",
        data: result,
    });
});

// update profile

const updateProfile = catchAsync(async (req: Request, res: Response) => {

    const userId = req?.user?.userId;
    const payload = req?.body;
    console.log(payload)
    if (payload === undefined || Object.keys(payload).length === 0) {
        throw new AppError(httpStatus.BAD_REQUEST, "Payload is Required.");
    }

    const result = await UserServices.updateProfile(userId as string, payload);

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Profile Update Successfully",
        data: result,
    });
});



const getAllUsers = catchAsync(async (req: Request, res: Response) => {
    const query = req.query;

    const result = await UserServices.getAllUsers(query);

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Users Retrieved Successfully",
        data: result,
    });
});

const getSingleUser = catchAsync(async (req: Request, res: Response) => {
    const { userId } = req.params;

    const result = await UserServices.getSingleUser(userId as string);

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "User Retrieved Successfully",
        data: result,
    });
});


const updateUserStatus = catchAsync(async (req: Request, res: Response) => {
    const { userId } = req.params;
    const { status } = req.body;

    if (!status) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "User status is required."
        );
    }

    const result = await UserServices.updateUserStatus(
        userId as string,
        status
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "User Status Updated Successfully",
        data: result,
    });
});



export const UserController = {
    uploadProfileImage,
    updateProfile,
    getAllUsers,
    updateUserStatus,
    getSingleUser
};