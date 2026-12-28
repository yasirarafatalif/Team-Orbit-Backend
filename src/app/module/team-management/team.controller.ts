import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { Request, Response } from "express";
import { sendResponse } from "../../utils/sendResponse";
import { TeamService } from "./team.service";
import { RequestWithUser } from "../../middleware/checkAuth";
import { IAddTeamMember, IUpdateTeamMember } from "./team.interface";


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
        user as RequestWithUser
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
        req?.user as RequestWithUser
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
        req?.user as RequestWithUser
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


const addTeamMember = catchAsync(async (req: Request, res: Response) => {
    const result = await TeamService.addTeamMember(
        req.params.teamId as string,
        req.body as IAddTeamMember,
        req.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.CREATED,
        success: true,
        message: "Team member added successfully.",
        data: result,
    });
});


// update members role and status
const updateTeamMember = catchAsync(
    async (req: Request, res: Response) => {
        const result = await TeamService.updateTeamMember(
            req.params.teamId as string,
            req.params.memberId as string,
            req.body as IUpdateTeamMember,
            req.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Team member updated successfully.",
            data: result,
        });
    }
);

// delete team 

const deleteTeam = catchAsync(async (req: Request, res: Response) => {
    const { teamId } = req.params;
    const user = req.user;

    const result = await TeamService.deleteTeam(teamId as string, user as RequestWithUser);

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Team deleted successfully",
        data: result,
    });
});

// remove team members
const removeTeamMember = catchAsync(
    async (req: Request, res: Response) => {
        const { teamId, memberId } = req.params;
        const user = req.user;

        const result = await TeamService.removeTeamMember(
            teamId as string,
            memberId as string,
            user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Team member removed successfully",
            data: result,
        });
    }
); 

// team overview statistics
const getTeamOverview = catchAsync(
    async (req: Request, res: Response) => {
        const { teamId } = req.params;
        const user = req.user;

        const result = await TeamService.getTeamOverview(
            teamId as string,
            user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Team overview retrieved successfully",
            data: result,
        });
    }
);


export const TeamController = {
    createTeam,
    getAllTeams,
    getTeamDetails,
    getTeamMembers,
    addTeamMember,
    updateTeamMember,
    removeTeamMember,
    deleteTeam,
    getTeamOverview
};
