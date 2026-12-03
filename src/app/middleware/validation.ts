
import { NextFunction, Request, Response } from "express";
import { catchAsync } from "../utils/catchAsync";
import httpStatus from "http-status";
import z from "zod";
import { AppError } from "../utils/AppError";

export const validateRequest = (zodSchema: z.ZodObject) => {
    return catchAsync((req: Request, res: Response, next: NextFunction) => {
        // const payload = req.body ?? {};
        const payload = {
            body: req.body ?? {},
            params: req.params,
            query: req.query,
        };

        const result = zodSchema.safeParse(payload);

        if (!result.success) {
            const errors = result.error.issues.map((issue) => ({
                field: issue.path.join("."),
                message: issue.message,
            }));

            throw new AppError(
                httpStatus.BAD_REQUEST,
                JSON.stringify(errors)
            );
        }

        req.body = result.data.body;

        next();
    });
};
