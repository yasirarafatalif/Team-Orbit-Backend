
import { z } from "zod";

const getAllAuditLogs = z.object({
    query: z.object({
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(10),
        search: z.string().trim().optional(),
        action: z.string().trim().optional(),
        entity: z.string().trim().optional(),
        startDate: z.string().datetime().optional(),
        endDate: z.string().datetime().optional(),
    }).refine(
        (data) => {
            if (data.startDate && data.endDate) {
                return new Date(data.startDate) <= new Date(data.endDate);
            }
            return true;
        },
        {
            message: "startDate cannot be greater than endDate",
            path: ["endDate"],
        }
    ),
});

export const AuditLogValidation = {
    getAllAuditLogs,
};
