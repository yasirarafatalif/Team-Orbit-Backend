import httpStatus from 'http-status';
import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { RequestWithUser } from "../../middleware/checkAuth";
import { sendResponse } from '../../utils/sendResponse';
import { Super_Admin_Services } from './super_admin.service';
import { IAuditLogQuery, IGetAllAuditQuery, IGetAllPaymentsQuery, IGetAllRefundsQuery, IOrganizationQuery, IOrganizationRequestQuery } from './super_admin.interface';
import { AppError } from '../../utils/AppError';
import { Role } from '../../../generated/prisma/enums';

// get all organization

const getAllOrganizations = catchAsync(
    async (req: Request, res: Response) => {
        const result = await Super_Admin_Services.getAllOrganizations(
            req.query as unknown as IOrganizationQuery
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Organizations retrieved successfully",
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

// get single organization

const getSingleOrganization = catchAsync(
    async (req: Request, res: Response) => {
        const { organizationId } = req.params;

        const result = await Super_Admin_Services.getSingleOrganization(
            organizationId as string
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Organization details retrieved successfully",
            data: result,
        });
    }
);

// update organization 
const updateOrganizationStatus = catchAsync(
    async (req: Request, res: Response) => {
        const { organizationId } = req.params;

        const result = await Super_Admin_Services.updateOrganizationStatus(
            req.params.organizationId as string,
            req.body,
            req.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Organization status updated successfully",
            data: result,
        });
    }
);


// delete organization
const deleteOrganization = catchAsync(
    async (req: Request, res: Response) => {
        const { organizationId } = req.params;

        const result = await Super_Admin_Services.deleteOrganization(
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

const reviewOrganizationRequest = catchAsync(async (req: Request, res: Response) => {
    const { requestId } = req.params;
    const user = req?.user as RequestWithUser;
    const payload = req?.body;

    const result = await Super_Admin_Services.reviewOrganizationRequest(requestId as string, payload, user);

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
            await Super_Admin_Services.getAllOrganizationRequests(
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

// get single organization member

const getOrganizationMembers = catchAsync(
    async (req: Request, res: Response) => {
        const { organizationId } = req.params;

        const result =
            await Super_Admin_Services.getOrganizationMembers(
                organizationId as string,
                req.query as unknown as IOrganizationQuery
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
            data: {
                organization: result.organization,
                members: result.data,
            },
        });
    }
);

// dashboard overview
const getDashboardOverview = catchAsync(
    async (req: Request, res: Response) => {
        const result =
            await Super_Admin_Services.getDashboardOverview();

        sendResponse(res, {
            success: true,
            statusCode: httpStatus.OK,
            message: "Dashboard overview retrieved successfully",
            data: result,
        });
    }
);

// get all users
const getAllUsers = catchAsync(async (req: Request, res: Response) => {
    const query = req.query;

    const result = await Super_Admin_Services.getAllUsers(query);

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Users Retrieved Successfully",
        data: result,
    });
});


// get single user
const getSingleUser = catchAsync(
    async (req: Request, res: Response) => {
        const { userId } = req.params;

        const result = await Super_Admin_Services.getSingleUser(
            userId as string
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "User Retrieved Successfully",
            data: result,
        });
    }
);

const updateUserStatus = catchAsync(async (req: Request, res: Response) => {
    const { userId } = req.params;
    const { status } = req.body;


    const result = await Super_Admin_Services.updateUserStatus(
        userId as string,
        status,
        req?.user as RequestWithUser
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "User Status Updated Successfully",
        data: result,
    });
});


const updateUserRole = catchAsync(
    async (req: Request, res: Response) => {
        const { userId } = req.params;
        const { role } = req.body;

        const result = await Super_Admin_Services.updateUserRole(
            req.params.userId as string,
            req.body.role,
            req.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "User Role Updated Successfully",
            data: result,
        });
    }
);


const deleteUser = catchAsync(
    async (req: Request, res: Response) => {
        const { userId } = req.params;

        const result = await Super_Admin_Services.deleteUser(
            userId as string,
            req?.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "User Deleted Successfully",
            data: result,
        });
    }
);


const getUserOrganizations = catchAsync(
    async (req: Request, res: Response) => {
        const { userId } = req.params;
        const query = req.query;

        const result =
            await Super_Admin_Services.getUserOrganizations(
                userId as string,
                query
            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "User Organizations Retrieved Successfully",
            data: result,
        });
    }
);


const getUserPayments = catchAsync(async (req: Request, res: Response) => {
    const { userId } = req.params;
    const query = req.query;

    const result = await Super_Admin_Services.getUserPayments(
        userId as string,
        query
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "User Payment History Retrieved Successfully",
        data: result,
    });
});


const getUserSubscriptions = catchAsync(async (req: Request, res: Response) => {
    const { userId } = req.params;
    const query = req.query;

    const result = await Super_Admin_Services.getUserSubscriptions(
        userId as string,
        query
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "User Subscription History Retrieved Successfully",
        data: result,
    });
});


const getAllSubscriptions = catchAsync(async (req: Request, res: Response) => {
    const query = req.query;

    const result = await Super_Admin_Services.getAllSubscriptions(query);

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Subscriptions Retrieved Successfully",
        data: result,
    });
});


const getSingleSubscription = catchAsync(async (req: Request, res: Response) => {
    const { subscriptionId } = req.params;

    const result = await Super_Admin_Services.getSingleSubscription(
        subscriptionId as string
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Subscription Retrieved Successfully",
        data: result,
    });
});



const getAllPayments = catchAsync(async (req, res) => {
    const result = await Super_Admin_Services.getAllPayments(
        req.query as IGetAllPaymentsQuery
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Payments retrieved successfully!",
        meta: result.meta,
        data: result.data,
    });
});



const getSinglePayment = catchAsync(async (req: Request, res: Response) => {
    const { paymentId } = req.params;

    const result = await Super_Admin_Services.getSinglePayment(paymentId as string);

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Payment Details Retrieved Successfully",
        data: result,
    });
});


const getAllRefunds = catchAsync(async (req, res) => {
    const result = await Super_Admin_Services.getAllRefunds(
        req.query as IGetAllRefundsQuery
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Refunds retrieved successfully!",
        meta: result.meta,
        data: result.data,
    });
});


const getSingleRefund = catchAsync(async (req, res) => {
    const result = await Super_Admin_Services.getSingleRefund(
        req.params.refundId as string
    );

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Refund retrieved successfully!",
        data: result,
    });
});


// Get All Audit Logs
const getAllAuditLogs = catchAsync(
    async (req: Request, res: Response) => {
        const result =
            await Super_Admin_Services.getAllAuditLogs(
                req.query as unknown as IGetAllAuditQuery
            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Audit logs retrieved successfully!",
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

// Get Single Audit Log
const getSingleAuditLog = catchAsync(
    async (req: Request, res: Response) => {
        const result =
            await Super_Admin_Services.getAuditLogById(
                req.params.auditLogId as string
            );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Audit log retrieved successfully!",
            data: result,
        });
    }
);


export const Super_Admin_Controller = {
    getAllAuditLogs,
    getSingleAuditLog,
    getSingleRefund,
    getAllRefunds,
    getSinglePayment,
    getAllPayments,
    getSingleSubscription,
    getAllSubscriptions,
    getUserSubscriptions,
    getUserPayments,
    getUserOrganizations,
    deleteUser,
    updateUserStatus,
    getSingleUser,
    updateUserRole,
    getDashboardOverview,
    getAllUsers,
    reviewOrganizationRequest,
    getAllOrganizationRequests,
    getAllOrganizations,
    getSingleOrganization,
    updateOrganizationStatus,
    deleteOrganization,
    getOrganizationMembers

}