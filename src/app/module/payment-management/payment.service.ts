import { randomUUID } from "crypto";
import httpStatus from "http-status";

import {
    Role,
    OrganizationMemberStatus,
    OrganizationMemberRole,
    SubscriptionStatus,
    PaymentStatus,
    PaymentGateway,
    BillingCycle,
} from "../../../generated/prisma/enums";

import config from "../../config";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import { RequestWithUser } from "../../middleware/checkAuth";
import SSLCommerzPayment from "sslcommerz-lts";
import { IPaymentHistoryQuery, ISSLCOMMERZSuccessPayload } from "./payment.interface";
import axios from "axios";
import { addMinutes, addMonths, addYears, isAfter } from "date-fns";
import { checkOrganizationAdminPermission } from "../../utils/Role-Check.utlis";
import { EmailService } from "../../utils/email.service";
import { AuditLogService } from "../audit-log/audit-log.service";

const storeId = config.ssl_store_id;
const storePassword = config.ssl_store_password;
const isLive = String(config.ssl_live).toLowerCase() === "true";

const initPayment = async (
    subscriptionId: string,
    user: RequestWithUser
) => {
    if (!storeId || !storePassword) {
        throw new Error("SSLCommerz credentials are missing");
    }
    const sslcz = new SSLCommerzPayment(
        storeId,
        storePassword,
        isLive
    );


    //  Find subscription with plan and organization
    const subscription = await prisma.subscription.findUnique({
        where: {
            id: subscriptionId,
        },
        include: {
            plan: true,
        },
    });

    if (!subscription) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Subscription not found"
        );
    }

    const organizationId = subscription.organizationId;

    //  Only pending subscription
    if (subscription.status !== SubscriptionStatus.PENDING) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Payment can only be created for a pending subscription"
        );
    }

    //  Organization permission
    // if (user.role !== Role.SUPER_ADMIN) {
    //     const membership = await prisma.organizationMember.findFirst({
    //         where: {
    //             organizationId: subscription.organizationId,
    //             userId: user.userId,
    //             status: OrganizationMemberStatus.ACTIVE,
    //         },
    //     });

    //     if (!membership) {
    //         throw new AppError(
    //             httpStatus.FORBIDDEN,
    //             "You are not an active member of this organization"
    //         );
    //     }

    //     const allowedRoles: OrganizationMemberRole[] = [
    //         OrganizationMemberRole.ORGANIZATION_OWNER,
    //         OrganizationMemberRole.ORGANIZATION_ADMIN,
    //     ];

    //     if (!allowedRoles.includes(membership.organizationRole)) {
    //         throw new AppError(
    //             httpStatus.FORBIDDEN,
    //             "Only organization owner or admin can make payment"
    //         );
    //     }
    // }

    await checkOrganizationAdminPermission(
        prisma,
        subscription.organizationId,
        user.userId,
        user.role
    );

    //  Check plan price
    const amount = Number(subscription.plan.price);
    const now = new Date();

    // Free plan: No payment required
    if (
        subscription.plan.billingCycle === BillingCycle.FREE &&
        amount === 0
    ) {
        const activatedSubscription = await prisma.$transaction(async (tx) => {

            // Find the latest valid subscription of this organization
            const previousActiveSubscription = await tx.subscription.findFirst({
                where: {
                    organizationId,
                    status: SubscriptionStatus.ACTIVE,
                    id: {
                        not: subscriptionId,
                    },
                    endDate: {
                        gt: now,
                    },
                },
                orderBy: {
                    endDate: "desc",
                },
            });

            // Determine start date
            const startDate =
                previousActiveSubscription?.endDate &&
                    isAfter(previousActiveSubscription.endDate, now)
                    ? previousActiveSubscription.endDate
                    : now;

            // Free plan duration
            // const endDate = addMonths(startDate, 1);
            const endDate = addMinutes(startDate, 5);

            // Activate subscription
            const activatedSubscription = await tx.subscription.update({
                where: {
                    id: subscriptionId,
                },
                data: {
                    status: SubscriptionStatus.ACTIVE,
                    startDate,
                    endDate,
                },
                include: {
                    plan: true,
                },
            });

            // Create Audit Log
            await AuditLogService.createAuditLog({
                actorId: user.userId,
                action: "SUBSCRIPTION_ACTIVATED",
                entity: "SUBSCRIPTION",
                entityId: activatedSubscription.id,
                description: `Free plan "${activatedSubscription.plan.name}" was activated.`,
                metadata: {
                    organizationId,
                    planId: activatedSubscription.planId,
                    planName: activatedSubscription.plan.name,
                    billingCycle: BillingCycle.FREE,
                    startDate: startDate.toISOString(),
                    endDate: endDate.toISOString(),
                    paymentRequired: false,
                },
            }, tx);

            return activatedSubscription;
        });

        return {
            paymentRequired: false,
            message: "Free plan activated successfully",
            subscription: activatedSubscription,
        };
    }

    // Paid plan validation
    if (amount <= 0) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Invalid plan price"
        );
    }
    //  Find customer information
    const customer = await prisma.user.findUnique({
        where: {
            id: user.userId,
        },
    });
    // console.log(customer)

    if (!customer || customer.isDeleted || customer.status !== "ACTIVE") {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Customer information not found"
        );
    }

    if (!customer.name || !customer.email || !customer.contactNumber) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Please update your name, email and contact number before payment"
        );
    }
    // Generate transaction ID
    const transactionId = `TEAMORBIT-${randomUUID()}`;

    // Check successful payment
    const successfulPayment = await prisma.payment.findFirst({
        where: {
            subscriptionId,
            status: PaymentStatus.SUCCESS,
        },
    });

    if (successfulPayment) {
        throw new AppError(
            httpStatus.CONFLICT,
            "This subscription has already been paid"
        );
    }

    // Find existing payment
    const existingPayment = await prisma.payment.findFirst({
        where: {
            subscriptionId,
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    // Do not overwrite an active payment session
    // if (existingPayment?.status === PaymentStatus.PROCESSING) {
    //     throw new AppError(
    //         httpStatus.CONFLICT,
    //         "A payment session is already processing"
    //     );
    // }

    // Create or update payment
    let payment;

    if (existingPayment) {
        payment = await prisma.payment.update({
            where: {
                id: existingPayment.id,
            },
            data: {
                transactionId,
                amount: subscription.plan.price,
                currency: subscription.plan.currency,
                gateway: PaymentGateway.SSLCOMMERZ,
                status: PaymentStatus.PENDING,
                paidAt: null,
                failedAt: null,

                logs: {
                    create: {
                        event: "PAYMENT_REINITIALIZED",
                        message: "Payment attempt reinitialized",
                    },
                },
            },
        });
    } else {
        payment = await prisma.payment.create({
            data: {
                subscriptionId,
                transactionId,
                paidById: user.userId,
                amount: subscription.plan.price,
                currency: subscription.plan.currency,
                gateway: PaymentGateway.SSLCOMMERZ,
                status: PaymentStatus.PENDING,

                logs: {
                    create: {
                        event: "PAYMENT_CREATED",
                        message: "Payment record created successfully",
                    },
                },
            },
        });
    }

    // SSLCommerz initialization data
    const data = {
        total_amount: amount,
        currency: subscription.plan.currency,
        tran_id: transactionId,

        success_url: `${config.back_url}/api/v1/billing/payments/sslcommerz/success`,
        fail_url: `${config.back_url}/api/v1/billing/payments/sslcommerz/fail`,
        cancel_url: `${config.back_url}/api/v1/billing/payments/sslcommerz/cancel`,
        ipn_url: `${config.back_url}/api/v1/billing/payments/sslcommerz/ipn`,

        shipping_method: "NO",

        product_name: subscription.plan.name,
        product_category: "SaaS Subscription",
        product_profile: "general",

        cus_name: customer.name,
        cus_email: customer.email,
        cus_phone: customer.contactNumber,

        cus_add1: customer.address || "Not Provided",
        cus_add2: "",
        cus_city: "Dhaka",
        cus_state: "Dhaka",
        cus_postcode: "1230",
        cus_country: "Bangladesh",

        value_a: subscription.id,
        value_b: subscription.organizationId,
        value_c: payment.id,
    };

    // Initialize SSLCommerz
    try {
        const gatewayResponse = await sslcz.init(data);

        if (
            gatewayResponse.status !== "SUCCESS" ||
            !gatewayResponse.GatewayPageURL
        ) {
            throw new Error("SSLCommerz session initialization failed");
        }

        await prisma.$transaction(async (tx) => {
            await tx.payment.update({
                where: {
                    id: payment.id,
                },
                data: {
                    status: PaymentStatus.PROCESSING,

                    logs: {
                        create: {
                            event: "PAYMENT_INITIALIZED",
                            message: "SSLCommerz session initialized successfully",
                        },
                    },
                },
            });

            await AuditLogService.createAuditLog({
                actorId: user.userId,
                action: "PAYMENT_INITIALIZED",
                entity: "PAYMENT",
                entityId: payment.id,
                description: `SSLCommerz payment session initialized for ${transactionId}.`,
                metadata: {
                    transactionId,
                    subscriptionId,
                    organizationId: subscription.organizationId,
                    amount: amount.toString(),
                    currency: subscription.plan.currency,
                    newStatus: PaymentStatus.PROCESSING,
                },
            }, tx);
        });
        return {
            paymentId: payment.id,
            transactionId,
            paymentUrl: gatewayResponse.GatewayPageURL,
        };

    } catch (error) {
        await prisma.$transaction(async (tx) => {
            await tx.payment.update({
                where: {
                    id: payment.id,
                },
                data: {
                    status: PaymentStatus.FAILED,
                    failedAt: new Date(),

                    logs: {
                        create: {
                            event: "PAYMENT_INITIALIZATION_FAILED",
                            message: "SSLCommerz payment initialization failed",
                        },
                    },
                },
            });

            await AuditLogService.createAuditLog({
                actorId: user.userId,
                action: "PAYMENT_INITIALIZATION_FAILED",
                entity: "PAYMENT",
                entityId: payment.id,
                description: `SSLCommerz payment initialization failed for ${transactionId}.`,
                metadata: {
                    transactionId,
                    subscriptionId,
                    organizationId: subscription.organizationId,
                    amount: amount.toString(),
                    currency: subscription.plan.currency,
                    previousStatus: PaymentStatus.PENDING,
                    newStatus: PaymentStatus.FAILED,
                },
            }, tx);
        });

        throw new AppError(
            httpStatus.BAD_GATEWAY,
            "Unable to initialize SSLCommerz payment"
        );
    }


};

const successPayment = async (
    payload: ISSLCOMMERZSuccessPayload
) => {
    const { val_id, tran_id } = payload;

    // Validate callback payload
    if (!val_id || !tran_id) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Invalid payment callback data"
        );
    }

    if (!storeId || !storePassword) {
        throw new Error("SSLCommerz credentials are missing");
    }

    // SSLCommerz validation
    const verifyResponse = await axios.get(
        "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php",
        {
            params: {
                val_id,
                store_id: config.ssl_store_id,
                store_passwd: config.ssl_store_password,
                format: "json",
            },
        }
    );

    const verifyData = verifyResponse.data;

    // Check verification status
    if (verifyData.status !== "VALID") {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Payment validation failed"
        );
    }

    // Find payment
    const payment = await prisma.payment.findUnique({
        where: {
            transactionId: tran_id,
        },
        include: {
            paidBy: true,
            subscription: {
                include: {
                    plan: true,
                },
            },
        },
    });

    if (!payment) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Payment not found"
        );
    }

    // Update database atomically
    const result = await prisma.$transaction(async (tx) => {

        // Recheck payment inside transaction
        const currentPayment = await tx.payment.findUnique({
            where: {
                id: payment.id,
            },
        });

        if (!currentPayment) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Payment not found"
            );
        }

        // Protect against duplicate callback
        if (currentPayment.status === PaymentStatus.SUCCESS) {
            return {
                alreadyProcessed: true,
                paymentId: currentPayment.id,
                invoiceNumber: null,
            };
        }

        if (
            currentPayment.status !== PaymentStatus.PENDING &&
            currentPayment.status !== PaymentStatus.PROCESSING
        ) {
            throw new AppError(
                httpStatus.BAD_REQUEST,
                "Payment is no longer processable"
            );
        }

        const now = new Date();

        // Find the latest valid subscription
        const activeSubscription = await tx.subscription.findFirst({
            where: {
                organizationId: payment.subscription.organizationId,
                status: SubscriptionStatus.ACTIVE,
                id: {
                    not: payment.subscriptionId,
                },
                endDate: {
                    gt: now,
                },
            },
            orderBy: {
                endDate: "desc",
            },
        });

        const startDate =
            activeSubscription?.endDate &&
                isAfter(activeSubscription.endDate, now)
                ? activeSubscription.endDate
                : now;

        let endDate: Date;

        switch (payment.subscription.plan.billingCycle) {
            case BillingCycle.MONTHLY:
                endDate = addMonths(startDate, 1);
                break;

            case BillingCycle.YEARLY:
                endDate = addYears(startDate, 1);
                break;

            case BillingCycle.FREE:
                endDate = addMinutes(startDate, 5);
                break;

            default:
                throw new AppError(
                    httpStatus.BAD_REQUEST,
                    "Invalid subscription billing cycle"
                );
        }

        // Update payment
        const updatedPayment = await tx.payment.update({
            where: {
                id: currentPayment.id,
            },
            data: {
                status: PaymentStatus.SUCCESS,
                gatewayTransactionId: verifyData.bank_tran_id,
                paidAt: now,

                logs: {
                    create: {
                        event: "PAYMENT_SUCCESS",
                        message: "Payment successfully verified by SSLCommerz",
                        metadata: verifyData,
                    },
                },
            },
        });

        // Activate subscription
        const updatedSubscription = await tx.subscription.update({
            where: {
                id: payment.subscriptionId,
            },
            data: {
                status: SubscriptionStatus.ACTIVE,
                startDate,
                endDate,
            },
        });

        // Create invoice
        const invoice = await tx.invoice.create({
            data: {
                invoiceNumber: `INV-${randomUUID()}`,
                paymentId: currentPayment.id,
                totalAmount: currentPayment.amount,
                currency: currentPayment.currency,
            },
        });

        // Payment Audit Log
        await AuditLogService.createAuditLog({
            actorId: payment.paidById,
            action: "PAYMENT_SUCCESS",
            entity: "PAYMENT",
            entityId: updatedPayment.id,
            description: `Payment ${updatedPayment.transactionId} was successfully verified.`,
            metadata: {
                transactionId: updatedPayment.transactionId,
                gatewayTransactionId: verifyData.bank_tran_id,
                amount: updatedPayment.amount.toString(),
                currency: updatedPayment.currency,
                previousStatus: currentPayment.status,
                newStatus: PaymentStatus.SUCCESS,
                subscriptionId: updatedSubscription.id,
                planName: payment.subscription.plan.name,
                invoiceId: invoice.id,
                invoiceNumber: invoice.invoiceNumber,
            },
        }, tx);

        // Subscription Audit Log
        await AuditLogService.createAuditLog({
            actorId: payment.paidById,
            action: "SUBSCRIPTION_ACTIVATED",
            entity: "SUBSCRIPTION",
            entityId: updatedSubscription.id,
            description: `Subscription for plan "${payment.subscription.plan.name}" was activated.`,
            metadata: {
                organizationId: updatedSubscription.organizationId,
                planId: updatedSubscription.planId,
                planName: payment.subscription.plan.name,
                previousStatus: SubscriptionStatus.PENDING,
                newStatus: SubscriptionStatus.ACTIVE,
                startDate: startDate.toISOString(),
                endDate: endDate.toISOString(),
                paymentId: updatedPayment.id,
            },
        }, tx);

        return {
            alreadyProcessed: false,
            paymentId: currentPayment.id,
            subscriptionId: payment.subscriptionId,
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            startDate,
            endDate,
        };
    });
    // Send payment confirmation email
    if (!result.alreadyProcessed) {
        try {
            await EmailService.sendEmail({
                to: payment.paidBy.email,
                subject: "Payment Successful | TeamOrbit",
                templateName: "payment-status",
                templateData: {
                    name: payment.paidBy.name,
                    amount: payment.amount.toString(),
                    currency: payment.currency,
                    transactionId: payment.transactionId,
                    planName: payment.subscription.plan.name,
                    invoiceNumber: result.invoiceNumber,
                    status: "SUCCESS",
                    statusTitle: "Payment Confirmed!",
                    message: "Your payment has been successfully verified by SSLCommerz.",
                    statusDescription: "Your subscription is now active on TeamOrbit.",
                    actionText: "Go to TeamOrbit",
                    actionUrl: config.frontend_url,
                    year: new Date().getFullYear(),
                },
            });
        } catch (error) {
            console.error("Payment confirmation email failed:", error);
        }
    }

    return {
        success: true,
        message: result.alreadyProcessed
            ? "Payment already verified"
            : "Payment verified successfully",
        ...result,
    };
};

const failPayment = async (payload: any) => {
    const { tran_id } = payload;

    if (!tran_id) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Transaction ID is required"
        );
    }

    const payment = await prisma.payment.findUnique({
        where: {
            transactionId: tran_id,
        },
        include: {
            paidBy: true,
            subscription: {
                include: {
                    plan: true,
                },
            },
        },
    });

    if (!payment) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Payment not found"
        );
    }

    if (payment.status === PaymentStatus.SUCCESS) {
        throw new AppError(
            httpStatus.CONFLICT,
            "Payment is already successful"
        );
    }

    if (
        payment.status === PaymentStatus.FAILED ||
        payment.status === PaymentStatus.CANCELLED
    ) {
        return {
            success: true,
            message: "Payment already processed",
        };
    }

    const failedAt = new Date();

    await prisma.$transaction(async (tx) => {
        await tx.payment.update({
            where: {
                id: payment.id,
            },
            data: {
                status: PaymentStatus.FAILED,
                failedAt,

                logs: {
                    create: {
                        event: "PAYMENT_FAILED",
                        message: "SSLCommerz payment failed",
                        metadata: payload,
                    },
                },
            },
        });

        await AuditLogService.createAuditLog({
            actorId: payment.paidById,
            action: "PAYMENT_FAILED",
            entity: "PAYMENT",
            entityId: payment.id,
            description: `Payment ${payment.transactionId} failed.`,
            metadata: {
                transactionId: payment.transactionId,
                amount: payment.amount.toString(),
                currency: payment.currency,
                previousStatus: payment.status,
                newStatus: PaymentStatus.FAILED,
                subscriptionId: payment.subscriptionId,
                planName: payment.subscription.plan.name,
                failedAt: failedAt.toISOString(),
            },
        }, tx);
    });

    // Send payment failed email
    try {
        await EmailService.sendEmail({
            to: payment.paidBy.email,
            subject: "Payment Failed | TeamOrbit",
            templateName: "payment-status",
            templateData: {
                name: payment.paidBy.name,
                amount: payment.amount.toString(),
                currency: payment.currency,
                transactionId: payment.transactionId,
                planName: payment.subscription.plan.name,
                status: "FAILED",
                statusTitle: "Payment Failed!",
                message: "Unfortunately, your payment could not be completed.",
                statusDescription:
                    "Please try again or contact our support team if the amount was deducted from your account.",
                actionText: "Go to TeamOrbit",
                actionUrl: config.frontend_url,
                year: new Date().getFullYear(),
            },
        });
    } catch (error) {
        console.error("Payment failed email error:", error);
    }

    return {
        success: true,
        message: "Payment marked as failed",
    };
};

const cancelPayment = async (payload: any) => {
    const { tran_id } = payload;

    if (!tran_id) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Transaction ID is required"
        );
    }

    const payment = await prisma.payment.findUnique({
        where: {
            transactionId: tran_id,
        },
        include: {
            paidBy: true,
            subscription: {
                include: {
                    plan: true,
                },
            },
        },
    });

    if (!payment) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Payment not found"
        );
    }

    if (payment.status === PaymentStatus.SUCCESS) {
        throw new AppError(
            httpStatus.CONFLICT,
            "Payment is already successful"
        );
    }

    if (
        payment.status === PaymentStatus.FAILED ||
        payment.status === PaymentStatus.CANCELLED
    ) {
        return {
            success: true,
            message: "Payment already processed",
        };
    }

    await prisma.$transaction(async (tx) => {
        await tx.payment.update({
            where: {
                id: payment.id,
            },
            data: {
                status: PaymentStatus.CANCELLED,
                logs: {
                    create: {
                        event: "PAYMENT_CANCELLED",
                        message: "Customer cancelled the payment",
                        metadata: payload,
                    },
                },
            },
        });

        await AuditLogService.createAuditLog({
            actorId: payment.paidById,
            action: "PAYMENT_CANCELLED",
            entity: "PAYMENT",
            entityId: payment.id,
            description: `Payment ${payment.transactionId} was cancelled by the customer.`,
            metadata: {
                transactionId: payment.transactionId,
                amount: payment.amount.toString(),
                currency: payment.currency,
                previousStatus: payment.status,
                newStatus: PaymentStatus.CANCELLED,
                subscriptionId: payment.subscriptionId,
                planName: payment.subscription.plan.name,
            },
        }, tx);
    });

    // Send payment cancelled email
    try {
        await EmailService.sendEmail({
            to: payment.paidBy.email,
            subject: "Payment Cancelled | TeamOrbit",
            templateName: "payment-status",
            templateData: {
                name: payment.paidBy.name,
                amount: payment.amount.toString(),
                currency: payment.currency,
                transactionId: payment.transactionId,
                planName: payment.subscription.plan.name,
                status: "CANCELLED",
                statusTitle: "Payment Cancelled!",
                message: "You cancelled the payment process.",
                statusDescription:
                    "No successful payment was recorded for this transaction. You can try again whenever you're ready.",
                actionText: "Go to TeamOrbit",
                actionUrl: config.frontend_url,
                year: new Date().getFullYear(),
            },
        });
    } catch (error) {
        console.error("Payment cancelled email error:", error);
    }

    return {
        success: true,
        message: "Payment cancelled successfully",
    };
};

// organizations payments history

const getPaymentHistory = async (
    organizationId: string,
    query: IPaymentHistoryQuery,
    user: RequestWithUser
) => {
    // Check organization access
    await checkOrganizationAdminPermission(
        prisma,
        organizationId,
        user.userId,
        user.role
    );

    // Pagination
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    // Payment filter
    const where = {
        subscription: {
            is: {
                organizationId,
            },
        },
    };

    // Fetch payments and total count
    const [payments, total] = await prisma.$transaction([
        prisma.payment.findMany({
            where,
            include: {
                subscription: {
                    select: {
                        id: true,
                        plan: {
                            select: {
                                id: true,
                                name: true,
                                slug: true,
                                billingCycle: true,
                            },
                        },
                    },
                },
                paidBy: {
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
            skip,
            take: limit,
        }),

        prisma.payment.count({
            where,
        }),
    ]);

    return {
        meta: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
        data: payments,
    };
};

// single payments details
const getPaymentDetails = async (
    paymentId: string,
    user: RequestWithUser
) => {
    const payment = await prisma.payment.findUnique({
        where: {
            id: paymentId,
        },
        include: {
            paidBy: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
            },
            subscription: {
                include: {
                    plan: true,
                },
            },
            invoice: true,
            logs: {
                orderBy: {
                    createdAt: "desc",
                },
            },
        },
    });

    if (!payment) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Payment not found"
        );
    }

    const organizationId = payment.subscription.organizationId;

    await checkOrganizationAdminPermission(
        prisma,
        organizationId,
        user.userId,
        user.role
    );

    return payment;
};


export const PaymentService = {
    initPayment,
    successPayment,
    failPayment,
    cancelPayment,
    getPaymentHistory,
    getPaymentDetails,
};