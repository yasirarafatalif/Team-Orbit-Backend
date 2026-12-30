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

        const doc = new PDFDocument({
            size: "A4",
            margin: 50,
            bufferPages: true,
        });

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${fileName}"`
        );

        doc.pipe(res);

        const pageWidth = doc.page.width;
        const contentWidth = pageWidth - 100;

        const primaryColor = "#4F46E5";
        const darkColor = "#111827";
        const mutedColor = "#6B7280";
        const lightColor = "#F3F4F6";
        const borderColor = "#E5E7EB";
        const successColor = "#059669";

        const formatDate = (date: Date) =>
            new Date(date).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "long",
                year: "numeric",
            });

        const formatAmount = (amount: any) =>
            Number(amount).toLocaleString("en-BD", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            });

        const drawSectionTitle = (title: string, y: number) => {
            doc
                .font("Helvetica-Bold")
                .fontSize(11)
                .fillColor(darkColor)
                .text(title, 50, y);

            doc
                .moveTo(50, y + 22)
                .lineTo(pageWidth - 50, y + 22)
                .strokeColor(borderColor)
                .lineWidth(1)
                .stroke();

            return y + 35;
        };

        // Header
        doc
            .rect(0, 0, pageWidth, 125)
            .fill(primaryColor);

        doc
            .font("Helvetica-Bold")
            .fontSize(26)
            .fillColor("#FFFFFF")
            .text("TEAMORBIT", 50, 38);

        doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor("#E0E7FF")
            .text("Work better. Grow together.", 50, 73);

        doc
            .font("Helvetica-Bold")
            .fontSize(22)
            .fillColor("#FFFFFF")
            .text("INVOICE", 380, 48, {
                width: 165,
                align: "right",
            });

        // Invoice information
        let y = 155;

        doc
            .font("Helvetica-Bold")
            .fontSize(10)
            .fillColor(mutedColor)
            .text("INVOICE NUMBER", 50, y);

        doc
            .font("Helvetica-Bold")
            .fontSize(12)
            .fillColor(darkColor)
            .text(invoice.invoiceNumber, 50, y + 18);

        doc
            .font("Helvetica-Bold")
            .fontSize(10)
            .fillColor(mutedColor)
            .text("ISSUED DATE", 280, y);

        doc
            .font("Helvetica-Bold")
            .fontSize(12)
            .fillColor(darkColor)
            .text(formatDate(invoice.issuedAt), 280, y + 18);

        // Payment status
        doc
            .roundedRect(430, y + 10, 115, 27, 6)
            .fill("#ECFDF5");

        doc
            .font("Helvetica-Bold")
            .fontSize(9)
            .fillColor(successColor)
            .text(payment.status, 430, y + 19, {
                width: 115,
                align: "center",
            });

        y += 75;

        // Customer information
        y = drawSectionTitle("BILL TO", y);

        doc
            .font("Helvetica-Bold")
            .fontSize(12)
            .fillColor(darkColor)
            .text(paidBy.name || "N/A", 50, y);

        doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor(mutedColor)
            .text(paidBy.email || "N/A", 50, y + 20);

        y += 75;

        // Subscription information
        y = drawSectionTitle("SUBSCRIPTION DETAILS", y);

        const details = [
            ["Plan Name", plan.name],
            [
                "Billing Cycle",
                subscription.plan.billingCycle,
            ],
            ["Transaction ID", payment.transactionId],
        ];

        details.forEach(([label, value]) => {
            doc
                .font("Helvetica")
                .fontSize(10)
                .fillColor(mutedColor)
                .text(label, 50, y);

            doc
                .font("Helvetica-Bold")
                .fontSize(10)
                .fillColor(darkColor)
                .text(String(value || "N/A"), 250, y, {
                    width: 295,
                });

            y += 27;
        });

        y += 10;

        // Amount table
        y = drawSectionTitle("PAYMENT SUMMARY", y);

        // Table header
        doc
            .rect(50, y, contentWidth, 32)
            .fill(lightColor);

        doc
            .font("Helvetica-Bold")
            .fontSize(10)
            .fillColor(darkColor)
            .text("DESCRIPTION", 65, y + 11);

        doc
            .text("AMOUNT", 400, y + 11, {
                width: 130,
                align: "right",
            });

        y += 32;

        // Table row
        doc
            .rect(50, y, contentWidth, 45)
            .strokeColor(borderColor)
            .lineWidth(1)
            .stroke();

        doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor(darkColor)
            .text(`${plan.name} Subscription`, 65, y + 17);

        doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor(darkColor)
            .text(
                `${formatAmount(invoice.totalAmount)} ${invoice.currency}`,
                380,
                y + 17,
                {
                    width: 150,
                    align: "right",
                }
            );

        y += 65;

        // Total amount
        doc
            .roundedRect(300, y, 245, 65, 8)
            .fill("#EEF2FF");

        doc
            .font("Helvetica-Bold")
            .fontSize(11)
            .fillColor(primaryColor)
            .text("TOTAL PAID", 320, y + 13);

        doc
            .font("Helvetica-Bold")
            .fontSize(17)
            .fillColor(darkColor)
            .text(
                `${formatAmount(invoice.totalAmount)} ${invoice.currency}`,
                320,
                y + 32
            );

        y += 110;

        // Footer
        doc
            .moveTo(50, y)
            .lineTo(pageWidth - 50, y)
            .strokeColor(borderColor)
            .stroke();

        doc
            .font("Helvetica-Bold")
            .fontSize(11)
            .fillColor(darkColor)
            .text(
                "Thank you for choosing TeamOrbit!",
                50,
                y + 22,
                {
                    width: contentWidth,
                    align: "center",
                }
            );

        doc
            .font("Helvetica")
            .fontSize(9)
            .fillColor(mutedColor)
            .text(
                "This is a computer-generated invoice and does not require a signature.",
                50,
                y + 42,
                {
                    width: contentWidth,
                    align: "center",
                }
            );

        doc
            .font("Helvetica")
            .fontSize(9)
            .fillColor(mutedColor)
            .text(
                `© ${new Date().getFullYear()} TeamOrbit. All rights reserved.`,
                50,
                y + 65,
                {
                    width: contentWidth,
                    align: "center",
                }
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