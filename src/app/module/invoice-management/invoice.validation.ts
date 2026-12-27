import { z } from "zod";

const getOrganizationInvoices = z.object({
    params: z.object({
        organizationId: z.string().uuid("Invalid organization ID"),
    }),

    query: z.object({
        page: z.coerce.number().int().min(1).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
        search: z.string().trim().optional(),
    }),
});
const getInvoiceDetails = z.object({
    params: z.object({
        invoiceId: z.string().uuid("Invalid invoice ID"),
    }),
});

const getMyInvoices = z.object({
    query: z.object({
        page: z.coerce.number().int().min(1).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
        search: z.string().trim().optional(),
    }),
});

const downloadInvoice = z.object({
    params: z.object({
        invoiceId: z.string().uuid("Invalid invoice ID"),
    }),
});

export const InvoiceValidation = {
    getOrganizationInvoices,
    getInvoiceDetails,
    getMyInvoices,
    downloadInvoice,
};