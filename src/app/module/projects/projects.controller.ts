import { Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { RequestWithUser } from "../../middleware/checkAuth";
import { sendResponse } from "../../utils/sendResponse";
import { ProjectService } from "./projects.service";
import { IProjectQuery } from "./projects.interface";


const createProject = catchAsync(async (req: Request, res: Response) => {
    const { organizationId } = req.params;

    const result = await ProjectService.createProject(
        organizationId as string,
        req.body,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.CREATED,
        success: true,
        message: "Project created successfully",
        data: result,
    });
});


const getAllProjects = catchAsync(async (req: Request, res: Response) => {
    const { organizationId } = req.params;

    const result = await ProjectService.getAllProjects(
        organizationId as string,
        req.query as IProjectQuery,
        req?.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Projects retrieved successfully",
        meta: result.meta,
        data: result.data,
    });
});


const getSingleProject = catchAsync(async (req: Request, res: Response) => {
    const { projectId } = req.params;

    const result = await ProjectService.getSingleProject(
        projectId as string,
        req?.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Project retrieved successfully",
        data: result,
    });
});

const updateProject = catchAsync(async (req: Request, res: Response) => {
    const { projectId } = req.params;

    const result = await ProjectService.updateProject(
        projectId as string,
        req.body,
        req?.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Project updated successfully",
        data: result,
    });
});




export const ProjectController = {
    createProject,
    getAllProjects,
    getSingleProject,
    updateProject,
};