import { Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { RequestWithUser } from "../../middleware/checkAuth";
import { sendResponse } from "../../utils/sendResponse";
import { ProjectService } from "./projects.service";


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

export const ProjectController = {
    createProject,
};