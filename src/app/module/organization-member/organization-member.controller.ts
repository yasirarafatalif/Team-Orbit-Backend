import httpStatus from 'http-status';
import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { RequestWithUser } from '../../middleware/checkAuth';
import { OrganizationMemberService } from './organization-member.service';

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




export const OrganizationMemberController = {
    inviteMember,
    respondMemberInvitation,

}