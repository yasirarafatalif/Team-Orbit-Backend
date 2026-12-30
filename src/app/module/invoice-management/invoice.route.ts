
import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";
import { InvoiceValidation } from "./invoice.validation";
import { InvoiceController } from "./invoice.controller";

const router = Router();

// Get Organization Invoices
router.get(
    "/organizations/:organizationId/invoices",
    auth(),
    validateRequest(InvoiceValidation.getOrganizationInvoices),
    InvoiceController.getOrganizationInvoices
);

// Get My Invoices
router.get(
    "/my-invoices",
    auth(),
    validateRequest(InvoiceValidation.getMyInvoices),
    InvoiceController.getMyInvoices
);

// Get Invoice Details
router.get(
    "/:invoiceId",
    auth(),
    validateRequest(InvoiceValidation.getInvoiceDetails),
    InvoiceController.getInvoiceDetails
);

// Download Invoice
router.get(
    "/:invoiceId/download",
    auth(),
    validateRequest(InvoiceValidation.downloadInvoice),
    InvoiceController.downloadInvoice
);

export const InvoiceRoute = router;