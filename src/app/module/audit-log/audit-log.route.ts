
import { Router } from "express";
import { AuditLogController } from "./audit-log.controller";
import { AuditLogValidation } from "./audit-log.validation";
import { auth } from "../../middleware/checkAuth";
import { validateRequest } from "../../middleware/validation";

const router = Router();

router.get(
    "/",
    auth(),
    validateRequest(AuditLogValidation.getAllAuditLogs),
    AuditLogController.getAllAuditLogs
);

router.get(
    "/:auditLogId",
    auth(),
    AuditLogController.getAuditLogById
);

export const AuditLogRoutes = router;
