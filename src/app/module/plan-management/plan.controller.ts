import httpStatus from 'http-status';
import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { PlanService } from './plan.service';
import { ICreatePlan, IUpdatePlan } from './plan.interface';
import { RequestWithUser } from '../../middleware/checkAuth';


const createPlan = catchAsync(async (req: Request, res: Response) => {
    const payload = req?.body;
    const user = req?.user;
    const result = await PlanService.createPlan(
        payload as ICreatePlan,
        user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.CREATED,
        success: true,
        message: "Plan created successfully",
        data: result,
    });
});

const getAllPlans = catchAsync(async (req: Request, res: Response) => {
    const result = await PlanService.getAllPlans();

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Plan retrieved successfully",
        data: result,
    });
});
const getSinglePlan = catchAsync(async (req: Request, res: Response) => {
    const result = await PlanService.getSinglePlan(
        req.params.planId as string
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Plan retrieved successfully",
        data: result,
    });
});

const updatePlan = catchAsync(async (req: Request, res: Response) => {
    const result = await PlanService.updatePlan(
        req.params.planId as string,
        req.body as IUpdatePlan,
        req?.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Plan updated successfully",
        data: result,
    });
});

const deletePlan = catchAsync(async (req: Request, res: Response) => {
    const result = await PlanService.deletePlan(
        req.params.planId as string,
        req?.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Plan deactivated successfully",
        data: result,
    });
});

export const PlanController = {
    createPlan,
    getSinglePlan,
    deletePlan,
    getAllPlans,
    updatePlan,
}