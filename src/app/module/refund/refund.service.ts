
import axios from "axios";
import { randomUUID } from "crypto";
import httpStatus from "http-status";
import { Prisma } from "../../../generated/prisma/client";
import {
    OrganizationMemberRole,
    PaymentGateway,
    PaymentStatus,
    RefundStatus,
} from "../../../generated/prisma/enums";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import { RequestWithUser } from "../../middleware/checkAuth";
import { checkOrganizationAdminPermission } from "../../utils/Role-Check.utlis";
import config from "../../config";
import { ICreateRefundPayload } from "./refund.interface";
import SSLCommerzPayment from "sslcommerz-lts";
import { differenceInHours } from "date-fns";
import { EmailService } from "../../utils/email.service";
import { AuditLogService } from "../audit-log/audit-log.service";


const storeId = config.ssl_store_id;
const storePassword = config.ssl_store_password;
const isLive = String(config.ssl_live).toLowerCase() === "true";
const SSLCOMMERZ_REFUND_URL = "https://sandbox.sslcommerz.com/validator/api/merchantTransIDvalidationAPI.php";

// Create Refund
const createRefund = async (
    paymentId: string,
    payload: ICreateRefundPayload,
    user: RequestWithUser,
) => {
    if (!config.ssl_store_id || !config.ssl_store_password) {
        throw new AppError(
            httpStatus.INTERNAL_SERVER_ERROR,
            "SSLCommerz credentials are missing",
        );
    }
    const sslcz = new SSLCommerzPayment(
        storeId,
        storePassword,
        isLive
    );
    const refundUser = await prisma.user.findUnique({
        where: {
            id: user.userId,
        },
        select: {
            name: true,
            email: true,
        },
    });

    // Find payment
    const payment = await prisma.payment.findUnique({
        where: { id: paymentId },
        include: {
            subscription: {
                select: {
                    organizationId: true,
                },
            },
        },
    });

    if (!payment) {
        throw new AppError(httpStatus.NOT_FOUND, "Payment not found");
    }

    const organizationId = payment.subscription.organizationId;

    // Organization permission
    await checkOrganizationAdminPermission(
        prisma,
        organizationId,
        user.userId,
        user.role,
    );

    // Validate payment
    if (payment.status !== PaymentStatus.SUCCESS) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Only successful payments can be refunded",
        );
    }

    if (payment.gateway !== PaymentGateway.SSLCOMMERZ) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Refund is only supported for SSLCommerz payments",
        );
    }

    if (!payment.gatewayTransactionId) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Gateway transaction ID not found",
        );
    }

    if (payload.amount <= 0) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Invalid refund amount",
        );
    };

    const REFUND_WINDOW_HOURS = 24;

    // Payment time check
    if (!payment.paidAt) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Payment date not found",
        );
    }

    const hoursSincePayment = differenceInHours(
        new Date(),
        payment.paidAt,
    );

    if (hoursSincePayment >= REFUND_WINDOW_HOURS) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Refund requests are only allowed within 24 hours of payment",
        );
    };

    const hasCreatedProject = await prisma.project.findFirst({
        where: {
            organizationId,
            createdAt: {
                gt: payment.paidAt!,
            },
            deletedAt: null,
        },
        select: {
            id: true,
        },
    });
    const hasAddedMembers = await prisma.organizationMember.findFirst({
        where: {
            organizationId,
            createdAt: {
                gt: payment.paidAt!,
            },
            status: "ACTIVE",
            organizationRole: {
                not: OrganizationMemberRole.ORGANIZATION_OWNER,
            },
        },
        select: {
            id: true,
        },
    });


    if (hasCreatedProject || hasAddedMembers) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Refund is not allowed because your subscription has already been used",
        );
    }


    // Reserve refund amount atomically
    const refund = await prisma.$transaction(
        async (tx) => {
            const existingRefunds = await tx.refund.aggregate({
                where: {
                    paymentId,
                    status: {
                        in: [
                            RefundStatus.PENDING,
                            RefundStatus.PROCESSING,
                            RefundStatus.SUCCESS,
                        ],
                    },
                },
                _sum: {
                    amount: true,
                },
            });

            const alreadyRefunded = Number(
                existingRefunds._sum.amount || 0,
            );

            const paidAmount = Number(payment.amount);
            const remainingAmount = paidAmount - alreadyRefunded;

            if (payload.amount > remainingAmount) {
                throw new AppError(
                    httpStatus.BAD_REQUEST,
                    `Maximum refundable amount is ${remainingAmount.toFixed(2)}`,
                );
            }

            const newRefund = await tx.refund.create({
                data: {
                    paymentId,
                    requestedById: user.userId,
                    amount: payload.amount,
                    reason: payload.reason,
                    status: RefundStatus.PENDING,
                },
            });

            await AuditLogService.createAuditLog({
                actorId: user.userId,
                action: "REFUND_REQUESTED",
                entity: "REFUND",
                entityId: newRefund.id,
                description: "A refund request was created.",
                metadata: {
                    paymentId,
                    organizationId,
                    amount: Number(newRefund.amount),
                    reason: payload.reason,
                    status: RefundStatus.PENDING,
                },
            }, tx);

            return newRefund;
        },
        {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
    );

    // Stable refund transaction ID (max 30 characters)
    const refundTransactionId = refund.id
        .replace(/-/g, "")
        .slice(0, 30);

    const data = {
        bank_tran_id: payment.gatewayTransactionId,
        refund_trans_id: refundTransactionId,
        refund_amount: Number(refund.amount).toFixed(2),
        refund_remarks: payload.reason || "TeamOrbit refund",
        refe_id: refund.id,
        store_id: config.ssl_store_id,
        store_passwd: config.ssl_store_password,
        v: 1,
        format: "json",

    }


    try {
        const response = await axios.get(SSLCOMMERZ_REFUND_URL, {
            params: data,
            timeout: 30000,
        });

        const gatewayResponse = response.data;
        // const gatewayResponse = sslcz.initiateRefund(data);

        if (gatewayResponse.APIConnect !== "DONE") {
            throw new AppError(
                httpStatus.BAD_GATEWAY,
                gatewayResponse.errorReason ||
                "SSLCommerz refund authentication failed",
            );
        }

        if (
            gatewayResponse.status !== "success" &&
            gatewayResponse.status !== "processing"
        ) {
            await prisma.$transaction(async (tx) => {
                const failedRefund = await tx.refund.update({
                    where: {
                        id: refund.id,
                    },
                    data: {
                        status: RefundStatus.FAILED,
                        failureReason:
                            gatewayResponse.errorReason ||
                            "SSLCommerz refund request failed",
                    },
                });

                await AuditLogService.createAuditLog({
                    actorId: user.userId,
                    action: "REFUND_FAILED",
                    entity: "REFUND",
                    entityId: failedRefund.id,
                    description: "SSLCommerz rejected the refund request.",
                    metadata: {
                        paymentId,
                        organizationId,
                        amount: Number(failedRefund.amount),
                        gateway: PaymentGateway.SSLCOMMERZ,
                        failureReason: failedRefund.failureReason,
                        status: RefundStatus.FAILED,
                    },
                }, tx);
            });

            throw new AppError(
                httpStatus.BAD_GATEWAY,
                gatewayResponse.errorReason ||
                "Unable to initiate refund",
            );
        }

        // Initiated does not mean money has been refunded.
        const updatedRefund = await prisma.$transaction(async (tx) => {
            const updated = await tx.refund.update({
                where: {
                    id: refund.id,
                },
                data: {
                    status: RefundStatus.PROCESSING,
                    gatewayRefundId: gatewayResponse.refund_ref_id || null,
                },
            });

            await AuditLogService.createAuditLog({
                actorId: user.userId,
                action: "REFUND_PROCESSING",
                entity: "REFUND",
                entityId: updated.id,
                description: "SSLCommerz accepted the refund request for processing.",
                metadata: {
                    paymentId,
                    organizationId,
                    amount: Number(updated.amount),
                    gateway: PaymentGateway.SSLCOMMERZ,
                    gatewayRefundId: updated.gatewayRefundId,
                    status: RefundStatus.PROCESSING,
                },
            }, tx);

            return updated;
        });

        try {
            await EmailService.sendEmail({
                to: "yasirarafatalif1@gmail.com",
                subject: "Your TeamOrbit Refund Request Has Been Submitted",
                templateName: "refund-initiated",
                templateData: {
                    name: refundUser?.name || "there",
                    amount: refund.amount.toString(),
                    refundReference: updatedRefund.gatewayRefundId,
                    dashboardUrl: config.frontend_url,
                    year: new Date().getFullYear(),
                },
            });
        } catch (error) {
            console.error("Refund notification email failed:", error);
        }


        return {
            message: "Refund request initiated successfully",
            data: updatedRefund,
        };
    } catch (error) {
        // Keep PENDING if the gateway request outcome is unknown.
        // This prevents the same amount from being refunded again.
        if (error instanceof AppError) {
            throw error;
        }

        throw new AppError(
            httpStatus.BAD_GATEWAY,
            "Unable to connect with SSLCommerz. Refund status requires verification.",
        );
    }
};

// Get Payment Refunds
const getPaymentRefunds = async (
    paymentId: string,
    user: RequestWithUser,
) => {
    const payment = await prisma.payment.findUnique({
        where: { id: paymentId },
        select: {
            id: true,
            subscription: {
                select: {
                    organizationId: true,
                },
            },
        },
    });

    if (!payment) {
        throw new AppError(httpStatus.NOT_FOUND, "Payment not found");
    }

    await checkOrganizationAdminPermission(
        prisma,
        payment.subscription.organizationId,
        user.userId,
        user.role,
    );

    return await prisma.refund.findMany({
        where: { paymentId },
        include: {
            requestedBy: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });
};

// Get Refund Details
const getRefundDetails = async (
    refundId: string,
    user: RequestWithUser,
) => {
    const refund = await prisma.refund.findUnique({
        where: { id: refundId },
        include: {
            payment: {
                include: {
                    subscription: {
                        select: {
                            organizationId: true,
                        },
                    },
                },
            },
            requestedBy: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
            },
        },
    });

    if (!refund) {
        throw new AppError(httpStatus.NOT_FOUND, "Refund not found");
    }

    await checkOrganizationAdminPermission(
        prisma,
        refund.payment.subscription.organizationId,
        user.userId,
        user.role,
    );

    return refund;
};

// Check Refund Status from SSLCommerz
const checkRefundStatus = async (
    refundId: string,
    user: RequestWithUser,
) => {
    const refund = await getRefundDetails(refundId, user);
    console.log("2. Refund details:", refund);

    if (!refund.gatewayRefundId) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Gateway refund reference ID not found",
        );
    }

    const response = await axios.get(SSLCOMMERZ_REFUND_URL, {
        params: {
            refund_ref_id: refund.gatewayRefundId,
            store_id: config.ssl_store_id,
            store_passwd: config.ssl_store_password,
            format: "json",
        },
        timeout: 30000,
    });

    const gatewayResponse = response.data;
    console.log(response.data)

    if (gatewayResponse.APIConnect !== "DONE") {
        throw new AppError(
            httpStatus.BAD_GATEWAY,
            gatewayResponse.errorReason ||
            "Unable to verify refund status",
        );
    }

    let refundStatus: RefundStatus;

    if (gatewayResponse.status === "refunded") {
        refundStatus = RefundStatus.SUCCESS;
    } else if (gatewayResponse.status === "processing") {
        refundStatus = RefundStatus.PROCESSING;
    } else {
        refundStatus = RefundStatus.FAILED;
    }

    const updatedRefund = await prisma.$transaction(async (tx) => {
        const updated = await tx.refund.update({
            where: { id: refundId },
            data: {
                status: refundStatus,
                ...(refundStatus === RefundStatus.SUCCESS && {
                    processedAt: gatewayResponse.refunded_on
                        ? new Date(gatewayResponse.refunded_on)
                        : new Date(),
                }),
                ...(refundStatus === RefundStatus.FAILED && {
                    failureReason:
                        gatewayResponse.errorReason ||
                        "Refund was not completed",
                }),
            },
        });

        if (refundStatus === RefundStatus.SUCCESS) {
            const successfulRefunds = await tx.refund.aggregate({
                where: {
                    paymentId: refund.paymentId,
                    status: RefundStatus.SUCCESS,
                },
                _sum: {
                    amount: true,
                },
            });

            const totalRefunded = Number(
                successfulRefunds._sum.amount || 0,
            );

            if (totalRefunded >= Number(refund.payment.amount)) {
                await tx.payment.update({
                    where: { id: refund.paymentId },
                    data: {
                        refundedAt: new Date(),
                    },
                });
            }
        }

        return updated;
    });

    return {
        message:
            refundStatus === RefundStatus.SUCCESS
                ? "Refund completed successfully"
                : refundStatus === RefundStatus.PROCESSING
                    ? "Refund is still processing"
                    : "Refund failed",
        data: updatedRefund,
    };
};

export const RefundService = {
    createRefund,
    getPaymentRefunds,
    getRefundDetails,
    checkRefundStatus,
};
