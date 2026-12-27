import httpStatus from 'http-status';
import { sendResponse } from "../../utils/sendResponse";
import { RequestWithUser } from '../../middleware/checkAuth';
import { InvoiceService } from './invoice.service';
import { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import PDFDocument from "pdfkit";

const getOrganizationInvoices = catchAsync(
    async (req: Request, res: Response) => {
        const result = await InvoiceService.getOrganizationInvoices(
            req.params.organizationId as string,
            req.query,
            req?.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Organization invoices retrieved successfully",
            meta: result.meta,
            data: result.data,
        });
    }
);

const getMyInvoices = catchAsync(
    async (req: Request, res: Response) => {
        const result = await InvoiceService.getMyInvoices(
            req.query,
            req?.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "My invoices retrieved successfully",
            meta: result.meta,
            data: result.data,
        });
    }
);

const getInvoiceDetails = catchAsync(
    async (req: Request, res: Response) => {
        const result = await InvoiceService.getInvoiceDetails(
            req.params.invoiceId as string,
            req?.user as RequestWithUser
        );

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "Invoice details retrieved successfully",
            data: result,
        });
    }
);

const downloadInvoice = catchAsync(
    async (req: Request, res: Response) => {
        const invoice = await InvoiceService.getInvoiceForDownload(
            req.params.invoiceId as string,
            req?.user as RequestWithUser
        );

        const payment = invoice.payment;
        const paidBy = payment.paidBy;
        const subscription = payment.subscription;
        const plan = subscription.plan;

        const fileName = `${invoice.invoiceNumber}.pdf`
            .replace(/[^a-zA-Z0-9._-]/g, "_");

        res.setHeader(
            "Content-Type",
            "application/pdf"
        );

        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${fileName}"`
        );

        const doc = new PDFDocument({
            size: "A4",
            margin: 50,
        });

        doc.pipe(res);

        doc
            .fontSize(24)
            .text("TEAMORBIT", { align: "center" });

        doc
            .fontSize(12)
            .text("INVOICE", { align: "center" });

        doc.moveDown(2);

        doc.fontSize(11);

        doc.text(`Invoice Number: ${invoice.invoiceNumber}`);
        doc.text(`Issued At: ${invoice.issuedAt.toDateString()}`);

        doc.moveDown();

        doc.text(`Customer Name: ${paidBy.name || "N/A"}`);
        doc.text(`Customer Email: ${paidBy.email || "N/A"}`);

        doc.moveDown();

        doc.text(`Plan: ${plan.name}`);
        doc.text(`Transaction ID: ${payment.transactionId}`);
        doc.text(`Payment Status: ${payment.status}`);

        doc.moveDown(2);

        doc
            .font("Helvetica-Bold")
            .fontSize(14)
            .text(
                `Total Amount: ${invoice.totalAmount.toString()} ${invoice.currency}`
            );

        doc.font("Helvetica");

        doc.moveDown(3);

        doc
            .fontSize(10)
            .text(
                "Thank you for choosing TeamOrbit.",
                { align: "center" }
            );

        doc.end();
    }
);

export const InvoiceController = {
    getOrganizationInvoices,
    getMyInvoices,
    getInvoiceDetails,
    downloadInvoice,
};