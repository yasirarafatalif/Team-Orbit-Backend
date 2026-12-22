import httpStatus from 'http-status';
import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { RequestWithUser } from "../../middleware/checkAuth";
import { sendResponse } from "../../utils/sendResponse";
import { TaskManagementService } from './task-management.service';
import { ICreateTask, IGetTeamTasks } from './task-management.interface';



const createTask = catchAsync(async (req: Request, res: Response) => {
    const result = await TaskManagementService.createTask(
        req.params.projectId as string,
        req.body as ICreateTask,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.CREATED,
        success: true,
        message: "Task created successfully",
        data: result,
    });
});


const getAllTasks = catchAsync(async (req, res) => {
    const result = await TaskManagementService.getAllTasks(
        req.params.projectId as string,
        req.query,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Tasks retrieved successfully",
        meta: {
            page: result.meta.page,
            limit: result.meta.limit,
            total: result.meta.total,
            totalPages: result.meta.totalPage,
        },
        data: result.data,
    });
});

const getSingleTask = catchAsync(async (req, res) => {
    const result = await TaskManagementService.getSingleTask(
        req.params.taskId as string,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Task retrieved successfully",
        data: result,
    });
});

const updateTask = catchAsync(async (req, res) => {
    const result = await TaskManagementService.updateTask(
        req.params.taskId as string,
        req.body,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Task updated successfully",
        data: result,
    });
});


const deleteTask = catchAsync(async (req, res) => {
    const result = await TaskManagementService.deleteTask(
        req.params.taskId as string,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Task deleted successfully",
        data: result,
    });
});

const getMyTasks = catchAsync(async (req, res) => {
    const result = await TaskManagementService.getMyTasks(
        req.query,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "My tasks retrieved successfully",
        meta: {
            page: result.meta.page,
            limit: result.meta.limit,
            total: result.meta.total,
            totalPages: result.meta.totalPage,
        },
        data: result.data,
    });
});

// Team tasks
const getTeamTasks = catchAsync(async (req, res) => {
    const result = await TaskManagementService.getTeamTasks(
        req.params.teamId as string,
        req.query as unknown as IGetTeamTasks,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Team tasks retrieved successfully",
        meta: {
            page: result.meta.page,
            limit: result.meta.limit,
            total: result.meta.total,
            totalPages: result.meta.totalPage,
        },
        data: result.data,
    });
});

export const TaskManagementController = {
    createTask,
    getAllTasks,
    getSingleTask,
    updateTask,
    deleteTask,
    getTeamTasks,
    getMyTasks,

}

