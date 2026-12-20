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


const assignTeamToProject = catchAsync(async (req, res) => {
    const result = await ProjectService.assignTeamToProject(
        req.params.projectId as string,
        req.body,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.CREATED,
        success: true,
        message: "Team assigned to project successfully",
        data: result,
    });
});


const getProjectTeams = catchAsync(async (req, res) => {
    const result = await ProjectService.getProjectTeams(
        req.params.projectId as string,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Project teams retrieved successfully",
        data: result,
    });
});
const getSingleProjectTeam = catchAsync(async (req, res) => {
    const result = await ProjectService.getSingleProjectTeam(
        req.params.projectId as string,
        req.params.teamId as string,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Project team retrieved successfully",
        data: result,
    });
});


const deleteProject = catchAsync(async (req, res) => {
    const result = await ProjectService.deleteProject(
        req.params.projectId as string,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Project deleted successfully",
        data: result,
    });
});


const getProjectOverview = catchAsync(async (req, res) => {
    const result = await ProjectService.getProjectOverview(
        req.params.projectId as string,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Project overview retrieved successfully",
        data: result,
    });
});

const getProjectStatistics = catchAsync(async (req, res) => {
    const result = await ProjectService.getProjectStatistics(
        req.params.projectId as  string,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Project statistics retrieved successfully",
        data: result,
    });
});


export const ProjectController = {
    createProject,
    getAllProjects,
    getSingleProject,
    updateProject,
    assignTeamToProject,
    getProjectTeams,
    getSingleProjectTeam,
    deleteProject,
    getProjectOverview,
    getProjectStatistics,
};