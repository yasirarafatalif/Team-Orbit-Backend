import { Router } from "express";
import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";
import { InvoiceValidation } from "./invoice.validation";
import { InvoiceController } from "./invoice.controller";

const router = Router();

// Organization Invoice History
router.get(
    "/organizations/:organizationId/invoices",
    auth(),
    validateRequest(InvoiceValidation.getOrganizationInvoices),
    InvoiceController.getOrganizationInvoices
);

// My Invoices
router.get(
    "/my-invoices",
    auth(),
    validateRequest(InvoiceValidation.getMyInvoices),
    InvoiceController.getMyInvoices
);

// Invoice Details
router.get(
    "/:invoiceId",
    auth(),
    validateRequest(InvoiceValidation.getInvoiceDetails),
    InvoiceController.getInvoiceDetails
);

// Download Invoice PDF
router.get(
    "/:invoiceId/download",
    auth(),
    validateRequest(InvoiceValidation.downloadInvoice),
    InvoiceController.downloadInvoice
);

export const InvoiceRoute = router;