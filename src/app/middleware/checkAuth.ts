import httpStatus from 'http-status';
import { NextFunction, Request, Response } from "express";
import { JwtPayload } from "jsonwebtoken";
import { Role } from "../../generated/prisma/enums";
import config from "../config";
import { prisma } from "../lib/prisma";
import { catchAsync } from "../utils/catchAsync";
import { jwtUtils } from "../utils/jwt";
import { AppError } from "../utils/AppError";


export interface RequestWithUser {
    email: string;
    name: string;
    userId: string;
    role: Role;
}
declare global {
    namespace Express {
        interface Request {
            user?: {
                email: string;
                name: string;
                userId: string;
                role: Role;
            }
        }
    }
}

// auth(Role.ADMIN, Role.USER, Role.Author)
// auth() => ...requiredRoles => [Role.ADMIN, Role.USER, Role.AUTHOR]
export const auth = (...requiredRoles: Role[]) => {
    return catchAsync(async (req: Request, res: Response, next: NextFunction) => {
        const token = req.cookies.accessToken ?
            req.cookies.accessToken
            :
            req.headers.authorization?.startsWith("Bearer ") ?
                req.headers.authorization?.split(" ")[1]
                : req.headers.authorization;

        if (!token) {
            throw new AppError(
                httpStatus.UNAUTHORIZED,
                "You are not logged in. Please log in to access this resource."
            );
        }

        const verifiedToken = jwtUtils.verifyToken(
            token,
            config.jwt_access_secret
        );

        if (!verifiedToken.success) {
            throw new AppError(
                httpStatus.UNAUTHORIZED,
                verifiedToken.error
            );
        }

        const { email, name, userId, role } = verifiedToken.data as JwtPayload;

        // Role authorization
        if (requiredRoles.length && !requiredRoles.includes(role)) {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Forbidden. You don't have permission to access this resource."
            );
        }

        const user = await prisma.user.findUnique({
            where: {
                id: userId,
            },
        });

        if (!user || user.email !== email || user.name !== name || user.role !== role) {
            throw new AppError(
                httpStatus.UNAUTHORIZED,
                "User not found or session is invalid. Please log in again."
            );
        }

        if (user.status === "BLOCKED") {
            throw new AppError(
                httpStatus.FORBIDDEN,
                "Your account has been blocked. Please contact support."
            );
        }

        req.user = {
            email,
            name,
            userId,
            role
        }

        next();

    }
    )
}
