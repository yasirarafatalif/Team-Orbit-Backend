import httpStatus from 'http-status';
import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { OrganizationServices } from './organization.service';
import { RequestWithUser } from '../../middleware/checkAuth';
import { AppError } from '../../utils/AppError';
import { IOrganizationMemberQuery, IOrganizationRequestQuery, IQuery } from './organization.interface';


// Get All Public Organizations
const getPublicOrganizations = catchAsync(
    async (req: Request, res: Response) => {
        const result = await OrganizationServices.getPublicOrganizations(
            req.query
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Public organizations retrieved successfully",
            meta: result.meta,
            data: result.data,
        });
    }
);


// Get Single Public Organization
const getPublicOrganizationDetails = catchAsync(
    async (req: Request, res: Response) => {
        const result =
            await OrganizationServices.getPublicOrganizationDetails(
                req.params.organizationId as string
            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Public organization details retrieved successfully",
            data: result,
        });
    }
);

//update organizations 
const updateOrganization = catchAsync(
    async (req: Request, res: Response) => {

        const { organizationId } = req.params;

        const result = await OrganizationServices.updateOrganization(
            organizationId as string,
            req.body,
            req?.user as RequestWithUser,
            req.file?.buffer
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Organization updated successfully",
            data: result,
        });
    }
);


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

// update status
const updateOrganizationStatus = catchAsync(
    async (req: Request, res: Response) => {
        const { organizationId } = req.params;

        const result =
            await OrganizationServices.updateOrganizationStatus(
                organizationId as string,
                req.body,
                req?.user as RequestWithUser
            );


        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Organization status updated successfully",
            data: result,
        });
    }
);


// Delete Organization
const deleteOrganization = catchAsync(
    async (req: Request, res: Response) => {
        const { organizationId } = req.params;

        const result = await OrganizationServices.deleteOrganization(
            organizationId as string,
            req?.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Organization deleted successfully",
            data: result,
        });
    }
);

// get my organization requests
const getMyOrganizationRequests = catchAsync(
    async (req: Request, res: Response) => {
        const result =
            await OrganizationServices.getMyOrganizationRequests(
                req.query as IQuery,
                req?.user as RequestWithUser
            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Your organization requests retrieved successfully.",
            data: result,
        });
    }
);




export const OrganizationController = {
    deleteOrganization,
    getMyOrganizationRequests,
    updateOrganization,
    updateOrganizationStatus,
    getPublicOrganizations,
    getPublicOrganizationDetails,
    applyForOrganization,
    createOrganization,
    getMyOrganizations,
    getSingleOrganization,
    getSingleOrganizationInvitation,
    getOrganizationInvitations,
    getOrganizationMembers,
    getSingleOrganizationMember

}