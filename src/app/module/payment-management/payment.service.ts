import { randomUUID } from "crypto";
import httpStatus from "http-status";

import {
    Role,
    OrganizationMemberStatus,
    OrganizationMemberRole,
    SubscriptionStatus,
    PaymentStatus,
    PaymentGateway,
} from "../../../generated/prisma/enums";

import config from "../../config";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import { RequestWithUser } from "../../middleware/checkAuth";
import SSLCommerzPayment from "sslcommerz-lts";

const createPayment = async (
    subscriptionId: string,
    user: RequestWithUser
) => {

    const storeId = config.ssl_store_id;
    const storePassword = config.ssl_store_password;

    if (!storeId || !storePassword) {
        throw new Error("SSLCommerz credentials are missing");
    }

    const isLive = String(config.ssl_live).toLowerCase() === "true";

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

    //  Only pending subscription
    if (subscription.status !== SubscriptionStatus.PENDING) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Payment can only be created for a pending subscription"
        );
    }

    //  Organization permission
    if (user.role !== Role.SUPER_ADMIN) {
        const membership = await prisma.organizationMember.findFirst({
            where: {
                organizationId: subscription.organizationId,
                userId: user.userId,
                status: OrganizationMemberStatus.ACTIVE,
            },
        });

        if (!membership) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "You are not an active member of this organization"
            );
        }

        const allowedRoles: OrganizationMemberRole[] = [
            OrganizationMemberRole.ORGANIZATION_OWNER,
            OrganizationMemberRole.ORGANIZATION_ADMIN,
        ];

        if (!allowedRoles.includes(membership.organizationRole)) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Only organization owner or admin can make payment"
            );
        }
    }

    //  Check plan price
    const amount = Number(subscription.plan.price);

    if (amount <= 0) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "This plan does not require payment"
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

    //  Generate transaction ID
    const transactionId = `TEAMORBIT-${randomUUID()}`;

    // Find existing payment for this subscription
    const existingPayment = await prisma.payment.findFirst({
        where: {
            subscriptionId,
            status: {
                in: [
                    PaymentStatus.PENDING,
                    PaymentStatus.PROCESSING,
                    PaymentStatus.FAILED,
                    PaymentStatus.CANCELLED,
                ],
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    // Prevent duplicate successful payment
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

    // Return existing active payment URL
    if (
        existingPayment?.status === PaymentStatus.PROCESSING &&
        existingPayment.paymentUrl
    ) {
        return {
            paymentId: existingPayment.id,
            transactionId: existingPayment.transactionId,
            paymentUrl: existingPayment.paymentUrl,
        };
    }

    //  Create payment in database
    const payment = await prisma.payment.create({
        data: {
            subscriptionId,
            transactionId,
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

    try {

        //  SSLCommerz initialization data
        const data = {
            total_amount: amount,
            currency: subscription.plan.currency,
            tran_id: transactionId,

            success_url: `${config.back_url}/api/v1/payments/sslcommerz/success`,
            fail_url: `${config.back_url}/api/v1/payments/sslcommerz/fail`,
            cancel_url: `${config.back_url}/api/v1/payments/sslcommerz/cancel`,
            ipn_url: `${config.back_url}/api/v1/payments/sslcommerz/ipn`,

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


        //  Initialize SSLCommerz
        const gatewayResponse = await sslcz.init(data);

        if (
            gatewayResponse.status !== "SUCCESS" ||
            !gatewayResponse.GatewayPageURL
        ) {
            throw new Error("SSLCommerz session initialization failed");
        }

        //  Update payment with gateway URL
        await prisma.payment.update({
            where: {
                id: payment.id,
            },
            data: {
                paymentUrl: gatewayResponse.GatewayPageURL,
                status: PaymentStatus.PROCESSING,

                logs: {
                    create: {
                        event: "PAYMENT_INITIALIZED",
                        message: "SSLCommerz payment session initialized successfully",
                    },
                },
            },
        });
        // console.log(gatewayResponse.GatewayPageURL)

        //  Return payment information
        return {
            paymentId: payment.id,
            transactionId,
            paymentUrl: gatewayResponse.GatewayPageURL,
        };


    } catch (error) {

        //  Mark payment as failed if gateway initialization fails
        await prisma.payment.update({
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

        throw new AppError(
            httpStatus.BAD_GATEWAY,
            "Unable to initialize SSLCommerz payment"
        );
    }
};

export const PaymentService = {
    createPayment,
};