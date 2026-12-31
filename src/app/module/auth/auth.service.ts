import httpStatus from 'http-status';
import bcrypt from 'bcryptjs'
import { JwtPayload, SignOptions } from 'jsonwebtoken'
import { AuthProvider, Role, UserStatus } from '../../../generated/prisma/enums'
import config from '../../config'
import { prisma } from '../../lib/prisma'
import { jwtUtils } from '../../utils/jwt'
import {
    IChangePasswordPayload,
    IEmailVerifyPayload,
    IForgotPasswordPayload,
    IGoogleLogInPayload,
    ILoginUserPayload,
    IRegisterUserPayload,
    IRequestUser,
    IResetPasswordPayload
} from './auth.interface'
import { TokenPayload } from 'google-auth-library'
import { googleClient } from '../../lib/googleAuth'
import { AppError } from '../../utils/AppError'
import crypto from 'crypto'
import { redisClient } from '../../lib/redis';
import { EmailService } from '../../utils/email.service';
import { AuditLogService } from '../audit-log/audit-log.service';


const registerUser = async (payload: IRegisterUserPayload) => {
    const { name, password } = payload;
    const email = payload.email.trim().toLowerCase();

    const isUserExists = await prisma.user.findUnique({
        where: { email },
    });

    if (isUserExists) {
        throw new AppError(httpStatus.BAD_REQUEST, "User with this email already exists");
    }

    const hashedPassword = await bcrypt.hash(password, 8);
    const expirationSeconds = 5 * 60;

    const otpKey = `user-registration-otp:${email}`;
    const otpValue = crypto.randomInt(100000, 1000000).toString();

    await redisClient.set(otpKey, otpValue, {
        expiration: {
            type: "EX",
            value: expirationSeconds,
        },
    });

    const userRegistrationKey = `user-registration-data:${email}`;
    const redisUserDataPayload = {
        name,
        email,
        password: hashedPassword,
    };

    await redisClient.set(
        userRegistrationKey,
        JSON.stringify(redisUserDataPayload),
        {
            expiration: {
                type: "EX",
                value: expirationSeconds,
            },
        },
    );
    // Send OTP email
    await EmailService.sendEmail({
        to: "yasirarafatalif1@gmail.com",
        subject: "Verify Your Email Address | TeamOrbit",
        templateName: "registration-otp",
        templateData: {
            name,
            email,
            otp: otpValue,
            year: new Date().getFullYear(),
        },
    });

    return null;
};

//verify email and otp and register user
const verifyEmailWithUser = async (payload: IEmailVerifyPayload) => {
    const { otp } = payload;
    const email = payload.email.trim().toLowerCase();
    const isUserExist = await prisma.user.findUnique({
        where: { email },
    });

    if (isUserExist?.status === "BLOCKED") {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been blocked. Please contact support."
        );
    }

    if (isUserExist?.emailVerified) {
        throw new AppError(
            httpStatus.CONFLICT,
            "Your email address has already been verified."
        );
    }

    if (isUserExist?.isDeleted || isUserExist?.status === "DELETED") {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been deleted. Please contact support."
        );
    }

    const otpKey = `user-registration-otp:${email}`;

    const redisOtp = await redisClient.get(otpKey);

    if (!redisOtp) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Invalid or expired OTP."
        );
    }

    if (redisOtp !== otp) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "OTP does not match."
        );
    }

    await redisClient.del(otpKey);
    const patientRegistrationKey = `user-registration-data:${email}`;

    const redisPatientData = await redisClient.get(patientRegistrationKey);


    if (!redisPatientData) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Patient not found."
        );
    }
    const patientPayload: IRegisterUserPayload = JSON.parse(redisPatientData);



    //create db to data
    const createdUser = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
            data: {
                name: patientPayload.name,
                email: patientPayload.email,
                password: patientPayload.password,
                role: Role.GUEST,
                status: UserStatus.ACTIVE,
                emailVerified: true,
            },
            omit: {
                password: true,
            },
        });

        await AuditLogService.createAuditLog(
            {
                actorId: user.id,
                action: "USER_REGISTERED",
                entity: "USER",
                entityId: user.id,
                description: "A new user registered successfully after email verification.",
                metadata: {
                    role: user.role,
                    authProvider: "CREDENTIAL",
                    emailVerified: true,
                },
            },
            tx
        );

        return user;
    });

    await redisClient.del(patientRegistrationKey);
    const { ...user } = createdUser;

    const jwtPayload = {
        userId: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
    };

    const accessToken = jwtUtils.createToken(
        jwtPayload,
        config.jwt_access_secret,
        config.jwt_access_expires_in as SignOptions,
    );

    const refreshToken = jwtUtils.createToken(
        jwtPayload,
        config.jwt_refresh_secret,
        config.jwt_refresh_expires_in as SignOptions,
    );

    // Send account created email
    await EmailService.sendEmail({
        // to: createdUser.email,
        to: "yasirarafatalif1@gmail.com",
        subject: "Account Created Successfully | TeamOrbit",
        templateName: "account-created-success",
        templateData: {
            name: createdUser.name,
            email: createdUser.email,
            year: new Date().getFullYear(),
            loginUrl: config.frontend_url + "/login",
        },
    });

    return {
        accessToken,
        refreshToken,
        user,
    };
};

const loginUser = async (payload: ILoginUserPayload) => {
    const { password } = payload
    const email = payload.email.trim().toLowerCase()

    const user = await prisma.user.findUnique({
        where: { email },
    })

    if (!user) {
        throw new AppError(httpStatus.NOT_FOUND, 'User not found')
    }

    if (user.status === UserStatus.BLOCKED) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            'Your account has been blocked. Please contact support.'
        );
    }

    if (user.isDeleted || user.status === UserStatus.DELETED) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            'Your account has been deleted. Please contact support.'
        );
    }

    if (!user.password) {
        throw new AppError(
            httpStatus.UNAUTHORIZED,
            'Invalid email or password.'
        );
    }

    const isPasswordMatched = await bcrypt.compare(password, user.password);

    if (!isPasswordMatched) {
        try {
            await AuditLogService.createAuditLog({
                actorId: user.id,
                action: "LOGIN_FAILED",
                entity: "USER",
                entityId: user.id,
                description: "User login failed due to invalid credentials.",
                metadata: {
                    reason: "INVALID_PASSWORD",
                },
            });
        } catch (error) {
            console.error("Failed to record login audit log:", error);
        }

        throw new AppError(
            httpStatus.UNAUTHORIZED,
            'Invalid email or password.'
        );
    };

    await AuditLogService.createAuditLog({
        actorId: user.id,
        action: "USER_LOGIN",
        entity: "USER",
        entityId: user.id,
        description: "User logged in successfully.",
        metadata: {
            authProvider: user.authProvider,
            role: user.role,
        },
    });

    const jwtPayload = {
        userId: user.id,
        name: user.name,
        email: user.email,
        role: user.role
    }

    const accessToken = jwtUtils.createToken(
        jwtPayload,
        config.jwt_access_secret,
        config.jwt_access_expires_in as SignOptions
    );

    const refreshToken = jwtUtils.createToken(
        jwtPayload,
        config.jwt_refresh_secret,
        config.jwt_refresh_expires_in as SignOptions
    );

    return {
        accessToken,
        refreshToken
    }
}

const getMe = async (user: IRequestUser) => {
    const isUserExists = await prisma.user.findUnique({
        where: {
            id: user.userId,
        },
        omit: {
            password: true,
        },
    })

    if (!isUserExists) {
        throw new AppError(httpStatus.NOT_FOUND, 'User not found')
    }

    return isUserExists
}

const refreshToken = async (token: string) => {
    const verifiedRefreshToken = jwtUtils.verifyToken(token, config.jwt_refresh_secret)
    if (!verifiedRefreshToken.success || !verifiedRefreshToken.data) {
        throw new AppError(
            httpStatus.UNAUTHORIZED,
            config.node_env === 'development'
                ? verifiedRefreshToken.error
                : 'Invalid or expired refresh token.'
        );
    }

    const data = verifiedRefreshToken.data as JwtPayload;

    const user = await prisma.user.findUnique({
        where: {
            id: data.userId,
        },
    });

    if (!user || user.isDeleted || user.status !== UserStatus.ACTIVE) {
        throw new AppError(
            httpStatus.UNAUTHORIZED,
            'User is inactive or not found. Please log in again.'
        );
    }

    const jwtPayload = {
        userId: user.id,
        name: user.name,
        email: user.email,
        role: user.role
    }

    const accessToken = jwtUtils.createToken(
        jwtPayload,
        config.jwt_access_secret,
        config.jwt_access_expires_in as SignOptions
    );

    const refreshToken = jwtUtils.createToken(
        jwtPayload,
        config.jwt_refresh_secret,
        config.jwt_refresh_expires_in as SignOptions
    );

    return {
        accessToken,
        refreshToken
    }
}

//google login auth services

const googleLogIn = async (payload: IGoogleLogInPayload) => {
    let googleIdTokenPayload: TokenPayload | null | undefined = null;
    try {
        const ticket = await googleClient.verifyIdToken({
            idToken: payload.idToken,
            audience: config.google_client_id,
        });
        googleIdTokenPayload = ticket.getPayload();
    } catch (error) {
        console.log("Google ID Token Verification Failed", error);

        throw new AppError(
            httpStatus.UNAUTHORIZED,
            "Invalid or expired Google ID token."
        );
    }

    if (!googleIdTokenPayload) {
        throw new AppError(
            httpStatus.UNAUTHORIZED,
            "Invalid or expired Google ID token."
        );
    }

    if (!googleIdTokenPayload.email) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Google account email not found."
        );
    }

    if (!googleIdTokenPayload.name) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Google account username not found."
        );
    }

    const ifPatientExistWithGoogleAuth = await prisma.user.findUnique({
        where: {
            email: googleIdTokenPayload.email,
            role: Role.GUEST,
            googleId: googleIdTokenPayload.sub,
        },
    });
    let user = ifPatientExistWithGoogleAuth;
    if (!ifPatientExistWithGoogleAuth) {
        const ifPatientExistWithCredentials = await prisma.user.findUnique({
            where: {
                email: googleIdTokenPayload.email,
                role: Role.GUEST,
                authProvider: AuthProvider.CREDENTIAL,
            },
        });

        if (ifPatientExistWithCredentials) {
            if (!ifPatientExistWithCredentials.emailVerified) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "Email not verified. Please verify your email first."
                );
            }

            if (ifPatientExistWithCredentials.status === UserStatus.BLOCKED) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "Your account has been blocked. Please contact support."
                );
            }

            if (
                ifPatientExistWithCredentials.isDeleted ||
                ifPatientExistWithCredentials.status === UserStatus.DELETED
            ) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "Your account has been deleted. Please contact support."
                );
            }

            user = await prisma.user.update({
                where: {
                    id: ifPatientExistWithCredentials.id,
                },

                data: {
                    googleId: googleIdTokenPayload.sub,
                },
            });
        } else {
            // Google Register
            user = await prisma.user.create({
                data: {
                    name: googleIdTokenPayload.name,
                    email: googleIdTokenPayload.email,
                    role: Role.GUEST,
                    googleId: googleIdTokenPayload.sub,
                    authProvider: AuthProvider.GOOGLE,
                    emailVerified: true,
                },
            });
        }
    }
    if (!user) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User not found."
        );
    }

    if (user.status === UserStatus.BLOCKED) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been blocked. Please contact support."
        );
    }

    if (user.isDeleted || user.status === UserStatus.DELETED) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been deleted. Please contact support."
        );
    }

    const jwtPayload = {
        userId: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
    };

    const accessToken = jwtUtils.createToken(
        jwtPayload,
        config.jwt_access_secret,
        config.jwt_access_expires_in as SignOptions,
    );

    const refreshToken = jwtUtils.createToken(
        jwtPayload,
        config.jwt_refresh_secret,
        config.jwt_refresh_expires_in as SignOptions,
    );

    return {
        accessToken,
        refreshToken,
    };
};

// forgot password

const forgetPassword = async (payload: IForgotPasswordPayload) => {
    const { email } = payload;

    const isUserExist = await prisma.user.findUnique({
        where: {
            email,
        },
    });

    if (!isUserExist) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User does not exist."
        );
    }

    if (isUserExist.status === "BLOCKED") {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been blocked. Please contact support."
        );
    }

    if (!isUserExist.emailVerified) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your email is not verified. Please verify your email first."
        );
    }

    if (isUserExist.isDeleted || isUserExist.status === "DELETED") {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been deleted. Please contact support."
        );
    }

    if (isUserExist.googleId && isUserExist.authProvider === "GOOGLE") {
        throw new AppError(
            httpStatus.CONFLICT,
            "This account is registered with Google. Please sign in using Google."
        );
    }
    const otp = crypto.randomInt(100000, 1000000).toString();
    const expirationSeconds = 5 * 60;

    const key = `forgot-password-otp:${isUserExist.email}`;

    await redisClient.set(key, otp, {
        expiration: {
            type: "EX",
            value: expirationSeconds,
        },
    });
    // Send password reset OTP email
    await EmailService.sendEmail({
        to: "yasirarafatalif1@gmail.com",
        subject: "Reset Your Password | TeamOrbit",
        templateName: "forgot-password",
        templateData: {
            name: isUserExist.name,
            email: isUserExist.email,
            otp,
            year: new Date().getFullYear(),
        },
    });
    await AuditLogService.createAuditLog({
        actorId: isUserExist.id,
        action: "PASSWORD_RESET_REQUESTED",
        entity: "USER",
        entityId: isUserExist.id,
        description: "User requested a password reset OTP.",
        metadata: {
            method: "EMAIL_OTP",
        },
    });
    return null;
};

//reset password
const resetPassword = async (payload: IResetPasswordPayload) => {
    const { email, otp, newPassword } = payload;

    if (!email) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Please enter your email address."
        );
    }

    if (!newPassword) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Please enter your new password."
        );
    }

    if (!otp) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Please enter your OTP."
        );
    }

    const isUserExist = await prisma.user.findUnique({
        where: {
            email,
        },
    });


    if (!isUserExist) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User does not exist."
        );
    }

    const name = isUserExist?.name;

    if (isUserExist.status === "BLOCKED") {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been blocked. Please contact support."
        );
    }

    if (!isUserExist.emailVerified) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your email is not verified. Please verify your email first."
        );
    }

    if (isUserExist.isDeleted || isUserExist.status === "DELETED") {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been deleted. Please contact support."
        );
    }

    if (isUserExist.googleId && isUserExist.authProvider === "GOOGLE") {
        throw new AppError(
            httpStatus.CONFLICT,
            "This account is registered with Google. Please use Google authentication."
        );
    }

    const key = `forgot-password-otp:${isUserExist.email}`;

    const redisOtp = await redisClient.get(key);

    if (!redisOtp) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "OTP is invalid or expired. Please request a new OTP."
        );
    }

    if (redisOtp !== otp) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "OTP does not match."
        );
    }

    const hashedNewPassword = await bcrypt.hash(
        newPassword,
        Number(config.bcrypt_salt_rounds),
    );

    await prisma.$transaction(async (tx) => {
        await tx.user.update({
            where: {
                id: isUserExist.id,
            },
            data: {
                password: hashedNewPassword,
            },
        });

        await AuditLogService.createAuditLog(
            {
                actorId: isUserExist.id,
                action: "PASSWORD_RESET",
                entity: "USER",
                entityId: isUserExist.id,
                description: "User reset their password successfully.",
                metadata: {
                    method: "EMAIL_OTP",
                },
            },
            tx
        );
    });

    await redisClient.del([key]);

    await EmailService.sendEmail({
        to: "yasirarafatalif1@gmail.com",
        subject: "Password Changed Successfully | TeamOrbit",
        templateName: "password-reset-success",
        templateData: {
            name,
            email,
            year: new Date().getFullYear(),
        },
    });

};

const changePassword = async (payload: IChangePasswordPayload) => {
    const { email, newPassword, password } = payload;

    if (!email) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Please enter your email address."
        );
    }

    if (!newPassword) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Please enter your new password."
        );
    }
    if (!password) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Please enter your current password."
        );
    }


    const isUserExist = await prisma.user.findUnique({
        where: {
            email,
        },
    });


    if (!isUserExist) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "User does not exist."
        );
    }
    const name = isUserExist?.name;

    if (isUserExist.status === "BLOCKED") {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been blocked. Please contact support."
        );
    }

    if (!isUserExist.emailVerified) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your email is not verified. Please verify your email first."
        );
    }

    if (isUserExist.isDeleted || isUserExist.status === "DELETED") {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Your account has been deleted. Please contact support."
        );
    }

    if (isUserExist.googleId && isUserExist.authProvider === "GOOGLE") {
        throw new AppError(
            httpStatus.CONFLICT,
            "This account is registered with Google. Please use Google authentication."
        );
    }

    const isPasswordMatched = await bcrypt.compare(password, isUserExist.password!);

    if (!isPasswordMatched) {
        throw new AppError(
            httpStatus.UNAUTHORIZED,
            "Current password is incorrect."
        );
    };

    const hashedNewPassword = await bcrypt.hash(
        newPassword,
        Number(config.bcrypt_salt_rounds),
    );

    await prisma.$transaction(async (tx) => {
        await tx.user.update({
            where: {
                id: isUserExist.id,
            },
            data: {
                password: hashedNewPassword,
            },
        });

        await AuditLogService.createAuditLog(
            {
                actorId: isUserExist.id,
                action: "PASSWORD_CHANGED",
                entity: "USER",
                entityId: isUserExist.id,
                description: "User changed their password successfully.",
            },
            tx
        );
    });



    await EmailService.sendEmail({
        to: "yasirarafatalif1@gmail.com",
        subject: "Password Changed Successfully | TeamOrbit",
        templateName: "password-reset-success",
        templateData: {
            name,
            email,
            year: new Date().getFullYear(),
        },
    });

    return null;

};

export const AuthService = {
    registerUser,
    loginUser,
    getMe,
    refreshToken,
    resetPassword,
    forgetPassword,
    googleLogIn,
    verifyEmailWithUser,
    changePassword
}
