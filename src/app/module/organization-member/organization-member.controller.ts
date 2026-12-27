import httpStatus from 'http-status';
import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { RequestWithUser } from '../../middleware/checkAuth';
import { OrganizationMemberService } from './organization-member.service';
import { IGetOrganizationInvitationsQuery } from './organization-member.interface';

const inviteMember = catchAsync(
    async (req: Request, res: Response) => {
        const { organizationId } = req.params;

        const result =
            await OrganizationMemberService.inviteMember(
                organizationId as string,
                req.body,
                req.user as RequestWithUser
            );

        sendResponse(res, {
            statusCode: httpStatus.CREATED,
            success: true,
            message: "Organization invitation sent successfully",
            data: result,
        });
    }
);


const respondMemberInvitation = catchAsync(
    async (req: Request, res: Response) => {
        const result =
            await OrganizationMemberService.respondMemberInvitation(
                req.body,
                req?.user as RequestWithUser
            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: `Invitation ${req.body.action.toLowerCase()} successfully`,
            data: result,
        });
    }
);

// update single organizations member status and role
const updateOrganizationMemberStatus = async (
    req: Request,
    res: Response
) => {
    const { organizationId, memberId } = req.params;
    const payload = req.body;
    const user = req?.user as RequestWithUser;

    const result = await OrganizationMemberService.updateOrganizationMemberStatus(
        organizationId as string,
        memberId as string,
        payload,
        user
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Organizations Members Status Update Successfully.",
        data: result,
    });
};


const removeOrganizationMember = catchAsync(
    async (req: Request, res: Response) => {
        const result =
            await OrganizationMemberService.removeOrganizationMember(
                req.params.organizationId as string,
                req.params.memberId as string,
                req?.user as RequestWithUser
            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Organization member removed successfully",
            data: result,
        });
    }
);


// CANCEL ORGANIZATION INVITATION

const deleteOrganizationInvitation = catchAsync(
    async (req: Request, res: Response) => {
        const result =
            await OrganizationMemberService.deleteOrganizationInvitation(
                req.params.organizationId as string,
                req.params.invitationId as string,
                req?.user as RequestWithUser
            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Invitation cancelled successfully",
            data: result,
        });
    }
);


// GET ORGANIZATION INVITATIONS

const getOrganizationInvitations = catchAsync(
    async (req: Request, res: Response) => {
        const result =
            await OrganizationMemberService.getOrganizationInvitations(
                req.params.organizationId as string,
                req.query as unknown as IGetOrganizationInvitationsQuery,
                req?.user as RequestWithUser
            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Organization invitations retrieved successfully",
            data: result,
        });
    }
);


const getMyInvitations = catchAsync(
    async (req: Request, res: Response) => {
        const result =
            await OrganizationMemberService.getMyInvitations(
                req.user as RequestWithUser
            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Your invitations retrieved successfully",
            data: result,
        });
    }
);



export const OrganizationMemberController = {
    inviteMember,
    respondMemberInvitation,
    updateOrganizationMemberStatus,
    removeOrganizationMember,
    deleteOrganizationInvitation,
    getMyInvitations,
    getOrganizationInvitations,
}