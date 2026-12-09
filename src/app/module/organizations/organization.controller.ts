import httpStatus from 'http-status';
import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { OrganizationServices } from './organization.service';
import { RequestWithUser } from '../../middleware/checkAuth';
import { AppError } from '../../utils/AppError';
import { IOrganizationMemberQuery, IOrganizationRequestQuery, IQuery } from './organization.interface';



const applyForOrganization = catchAsync(async (req: Request, res: Response) => {

    if (!req.file) {
        throw new AppError(httpStatus.BAD_REQUEST, "File not found.");
    }

    const user = req.user as RequestWithUser;
    const payload = req.body;

    await OrganizationServices.applyForOrganization(payload, user, req?.file?.buffer);

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Organization Apply Successfully. Please wait for the approval.",
        data: null,
    });
});


// only super-admin can access

const reviewOrganizationRequest = catchAsync(async (req: Request, res: Response) => {
    const { requestId } = req.params;
    const user = req?.user as RequestWithUser;
    const payload = req.body;

    const result = await OrganizationServices.reviewOrganizationRequest(requestId as string, payload, user);

    sendResponse(res, {
        success: true,
        statusCode: httpStatus.OK,
        message: "Organization request approved successfully.",
        data: result,
    });
}
);

// super_admin get all 
const getAllOrganizationRequests = catchAsync(
    async (req: Request, res: Response) => {
        const result =
            await OrganizationServices.getAllOrganizationRequests(
                req.query as IOrganizationRequestQuery
            );

        sendResponse(res, {
            success: true,
            statusCode: httpStatus.OK,
            message: "Organization requests retrieved successfully.",
            meta: {
                page: result.meta.page,
                limit: result.meta.limit,
                total: result.meta.total,
                totalPages: result.meta.totalPage,
            },
            data: result.data,
        });
    }
);



const createOrganization = catchAsync(async (req: Request, res: Response) => {

    // console.log(req.body)
    if (!req.file) {
        throw new AppError(httpStatus.BAD_REQUEST, "File not found.");
    }

    const user = req.user as RequestWithUser;
    const payload = req.body;

    const result = await OrganizationServices.createOrganization(payload, user, req?.file?.buffer);

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Organization Create Successfully",
        data: result,
    });
});

// get my all organizations
const getMyOrganizations = catchAsync(
    async (req: Request, res: Response) => {
        const user = req.user as RequestWithUser;
        const query = req.query as IQuery;

        const result = await OrganizationServices.getMyOrganizations(
            query,
            user,
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "My Organizations Retrieved Successfully",
            meta: {
                page: result.meta.page,
                limit: result.meta.limit,
                total: result.meta.total,
                totalPages: result.meta.totalPages,
            },
            data: result.data,
        });
    },
);

// get my single organizations 

const getSingleOrganization = catchAsync(
    async (req: Request, res: Response) => {
        const user = req.user as RequestWithUser;
        const { organizationId } = req.params;

        const result = await OrganizationServices.getSingleOrganization(
            organizationId as string,
            user,
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Organization Retrieved Successfully",
            data: result,
        });
    },
);



const createOrganizationInvitation = catchAsync(
    async (req, res) => {
        const { organizationId } = req.params;

        const result =
            await OrganizationServices.createOrganizationInvitation(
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

const getOrganizationInvitations = catchAsync(
    async (req, res) => {
        const { organizationId } = req.params;
        const user = req?.user as RequestWithUser;
        const query = req.query as IQuery;

        const result =
            await OrganizationServices.getOrganizationInvitations(
                organizationId as string,
                query,
                user,

            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Organization invitations retrieved successfully",
            meta: {
                page: result.meta.page,
                limit: result.meta.limit,
                total: result.meta.total,
                totalPages: result.meta.totalPage,
            },
            data: result.data,
        });
    }
);

const getSingleOrganizationInvitation = catchAsync(
    async (req, res) => {
        const { organizationId, invitationId } = req.params;

        const result =
            await OrganizationServices.getSingleOrganizationInvitation(
                organizationId as string,
                invitationId as string,
                req.user as RequestWithUser
            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Organization invitation retrieved successfully",
            data: result,
        });
    }
);


const respondOrganizationInvitation = catchAsync(
    async (req: Request, res: Response) => {
        const payload = req?.body;
        const user = req?.user;
        const result =
            await OrganizationServices.respondOrganizationInvitation(
                payload,
                user as RequestWithUser
            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message:
                result.action === "ACCEPTED"
                    ? "Organization invitation accepted successfully"
                    : "Organization invitation declined successfully",
            data: result,
        });
    }
);
const getOrganizationMembers = async (
    req: Request,
    res: Response
) => {
    const { organizationId } = req.params;

    const user = req?.user as RequestWithUser;

    const query = req.query as IOrganizationMemberQuery;

    const result = await OrganizationServices.getOrganizationMembers(
        organizationId as string,
        query,
        user
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Organization members retrieved successfully",
        meta: {
            page: result.meta.page,
            limit: result.meta.limit,
            total: result.meta.total,
            totalPages: result.meta.totalPage,
        },
        data: result,
    });
};
// get single members in organizations
const getSingleOrganizationMember = catchAsync(
    async (req: Request, res: Response) => {
        const { organizationId, memberId } = req.params;

        const user = req?.user as RequestWithUser;

        const result =
            await OrganizationServices.getSingleOrganizationMember(
                organizationId as string,
                memberId as string,
                user
            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Organization member retrieved successfully.",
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

    const result = await OrganizationServices.updateOrganizationMemberStatus(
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






export const OrganizationController = {
    applyForOrganization,
    createOrganization,
    getMyOrganizations,
    getSingleOrganization,
    getAllOrganizationRequests,
    createOrganizationInvitation,
    reviewOrganizationRequest,
    respondOrganizationInvitation,
    getSingleOrganizationInvitation,
    getOrganizationInvitations,
    updateOrganizationMemberStatus,
    getOrganizationMembers,
    getSingleOrganizationMember

}