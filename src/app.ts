import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import httpStatus from "http-status";
import config from "./app/config";
import { globalErrorHandler } from "./app/middleware/globalErrorHandler";
import { notFound } from "./app/middleware/notFound";
import { AuthRoutes } from "./app/module/auth/auth.route";
import { UserRoutes } from "./app/module/user-management/user.route";
import { OrganizationRoutes } from "./app/module/organization/organization.route";
import { SuperAdminRoutes } from "./app/module/super_admin/super_admin.route";
import { TeamRoutes } from "./app/module/team-management/team.route";
import { ProjectRoutes } from "./app/module/projects/projects.route";
import { TaskManagementRoute } from "./app/module/task-management/task-management.route";
import { PlanManagementRoute } from "./app/module/plan-management/plan.route";
import { SubscriptionRoute } from "./app/module/subscription-management/subscription.route";
import { PaymentRoute } from "./app/module/payment-management/payment.route";
import { OrganizationMemberRoutes } from "./app/module/organization-member/organization-member.route";
import { InvoiceRoute } from "./app/module/invoice-management/invoice.route";
import { RefundRoute } from "./app/module/refund/refund.route";
import { AuditLogRoutes } from "./app/module/audit-log/audit-log.route";

const app: Application = express();

app.use(
	cors({
		origin: config.frontend_url,
		credentials: true,
	}),
);

// Enable URL-encoded form data parsing
app.use(express.urlencoded({ extended: true }));

// Middleware to parse JSON bodies
app.use(express.json());
app.use(cookieParser());

app.use("/api/v1/auth", AuthRoutes);
app.use("/api/v1/users", UserRoutes);

app.use("/api/v1/organization-requests", OrganizationRoutes);
app.use("/api/v1/organization-members", OrganizationMemberRoutes);

app.use("/api/v1/admin", SuperAdminRoutes);

app.use("/api/v1/teams", TeamRoutes);
app.use("/api/v1/projects", ProjectRoutes);
app.use("/api/v1/tasks", TaskManagementRoute);

app.use("/api/v1/plans", PlanManagementRoute);

app.use("/api/v1/billing/subscriptions", SubscriptionRoute);
app.use("/api/v1/billing/payments", PaymentRoute);
app.use("/api/v1/billing/invoices", InvoiceRoute);
app.use("/api/v1/billing/refunds", RefundRoute);

app.use("/api/v1/audit-logs", AuditLogRoutes);

// Basic route
app.get("/", async (_req: Request, res: Response) => {
	res.status(httpStatus.OK).json({
		success: true,
		message: "Welcome to Team Orbit System Backend",
	});
});

app.use(globalErrorHandler);
app.use(notFound);

export default app;
