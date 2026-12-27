import httpStatus from 'http-status';
import { prisma } from "../../lib/prisma";
import { RequestWithUser } from "../../middleware/checkAuth";
import { AppError } from "../../utils/AppError";
import { checkOrganizationAdminPermission } from "../../utils/Role-Check.utlis";
import { IGetOrganizationInvoicesQuery } from "./invoice.interface";

const getOrganizationInvoices = async (
    organizationId: string,
    query: IGetOrganizationInvoicesQuery,
    user: RequestWithUser
) => {
    // Check organization permission
    await checkOrganizationAdminPermission(
        prisma,
        organizationId,
        user.userId,
        user.role
    );

    // Pagination
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    // Search
    const where = {
        payment: {
            subscription: {
                organizationId,
            },
        },
        ...(query.search && {
            invoiceNumber: {
                contains: query.search,
                mode: "insensitive" as const,
            },
        }),
    };

    // Get invoices and total count
    const [invoices, total] = await Promise.all([
        prisma.invoice.findMany({
            where,
            skip,
            take: limit,
            orderBy: {
                issuedAt: "desc",
            },
            include: {
                payment: {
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
                    },
                },
            },
        }),

        prisma.invoice.count({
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
        data: invoices,
    };
};

// Get my invoices
const getMyInvoices = async (
    query: IGetOrganizationInvoicesQuery,
    user: RequestWithUser
) => {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const where = {
        payment: {
            paidById: user.userId,
        },
        ...(query.search && {
            invoiceNumber: {
                contains: query.search,
                mode: "insensitive" as const,
            },
        }),
    };

    const [invoices, total] = await Promise.all([
        prisma.invoice.findMany({
            where,
            skip,
            take: limit,
            orderBy: {
                issuedAt: "desc",
            },
            include: {
                payment: {
                    include: {
                        subscription: {
                            include: {
                                plan: true,
                            },
                        },
                    },
                },
            },
        }),

        prisma.invoice.count({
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
        data: invoices,
    };
};

// Get invoice details
const getInvoiceDetails = async (
    invoiceId: string,
    user: RequestWithUser
) => {
    const invoice = await prisma.invoice.findUnique({
        where: {
            id: invoiceId,
        },
        include: {
            payment: {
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
                },
            },
        },
    });

    if (!invoice) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Invoice not found"
        );
    }

    // Check organization permission
    await checkOrganizationAdminPermission(
        prisma,
        invoice.payment.subscription.organizationId,
        user.userId,
        user.role
    );

    return invoice;
};


// Get invoice for PDF download
const getInvoiceForDownload = async (
    invoiceId: string,
    user: RequestWithUser
) => {
    const invoice = await prisma.invoice.findUnique({
        where: {
            id: invoiceId,
        },
        include: {
            payment: {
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
                },
            },
        },
    });

    if (!invoice) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Invoice not found"
        );
    }

    // Invoice owner can download their own invoice.
    // Organization admins and SUPER_ADMIN can also download it.
    if (invoice.payment.paidById !== user.userId) {
        await checkOrganizationAdminPermission(
            prisma,
            invoice.payment.subscription.organizationId,
            user.userId,
            user.role
        );
    }

    return invoice;
};


export const InvoiceService = {
    getOrganizationInvoices,
    getMyInvoices,
    getInvoiceDetails,
    getInvoiceForDownload,
};