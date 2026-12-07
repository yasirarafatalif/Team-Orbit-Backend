import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { Request, Response } from "express";
import { sendResponse } from "../../utils/sendResponse";
import { TeamService } from "./team.service";
import { RequestWithUser } from "../../middleware/checkAuth";


const createTeam = catchAsync(async (req: Request, res: Response) => {
    const { organizationId } = req.params;

    const user = req?.user;

    const result = await TeamService.createTeam(
        organizationId as string,
        req.body,
        user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.CREATED,
        success: true,
        message: "Team created successfully",
        data: result,
    });
});

const getAllTeams = catchAsync(async (req, res) => {
    const { organizationId } = req.params;
    const user = req?.user;


    const result = await TeamService.getAllTeams(
        organizationId as string,
        req.query,
        // user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Teams retrieved successfully",
        meta: {
            page: result.meta.page,
            limit: result.meta.limit,
            total: result.meta.total,
            totalPages: result.meta.totalPage,
        },
        data: result.data,
    });
});

const getTeamDetails = catchAsync(async (req, res) => {
    const { teamId } = req.params;

    const result = await TeamService.getTeamDetails(
        teamId as string,
        // req.user
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Team details retrieved successfully",
        data: result,
    });
});


const getTeamMembers = catchAsync(async (req, res) => {
    const { teamId } = req.params;

    const result = await TeamService.getTeamMembers(
        teamId as string,
        req.query,
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Team members retrieved successfully",
         meta: {
            page: result.meta.page,
            limit: result.meta.limit,
            total: result.meta.total,
            totalPages: result.meta.totalPage,
        },
        data: {
            team: result.team,
            members: result.data,
        },
    });
});

export const TeamController = {
    createTeam,
    getAllTeams,
    getTeamDetails,
    getTeamMembers
};
