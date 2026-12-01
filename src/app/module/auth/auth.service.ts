import httpStatus from 'http-status';
import bcrypt from 'bcryptjs'
import { JwtPayload, SignOptions } from 'jsonwebtoken'
import { AuthProvider, Role, UserStatus } from '../../../generated/prisma/enums'
import config from '../../config'
import { prisma } from '../../lib/prisma'
import { jwtUtils } from '../../utils/jwt'
import {
    IEmailVerifyPayload,
    IGoogleLogInPayload,
    ILoginUserPayload,
    IRegisterUserPayload,
    IRequestUser
} from './auth.interface'
import { TokenPayload } from 'google-auth-library'
import { googleClient } from '../../lib/googleAuth'
import { AppError } from '../../utils/AppError'
import crypto from 'crypto'
import { redisClient } from '../../lib/redis';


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

    //   await EmailService.sendEmail({
    //     to: payload.email,
    //     subject: "Verify Your Email Address | PH-Health-Care",
    //     templateName: "registration-otp",
    //     templateData: {
    //       name: name,
    //       email: email,
    //       otp: otpValue,
    //       year: new Date().getFullYear(),
    //     },
    //   });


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

    // send email
    // await EmailService.sendEmail({
    //     to: patientPayload.email,
    //     subject: "Account Created Successfully | PH-Health-Care",
    //     templateName: "account-created-success",
    //     templateData: {
    //         name: patientPayload.name,
    //         email: patientPayload.email,
    //         year: new Date().getFullYear(),
    //         loginUrl: "https:http://localhost:5000/login",
    //     },
    // });

    //create db to data
    const createdUser = await prisma.user.create({
        data: {
            name: patientPayload.name,
            email: patientPayload.email,
            password: patientPayload.password,
            role: Role.GUEST,
            status: UserStatus.ACTIVE,
            emailVerified: false,

        },
        omit: { password: true },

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
        throw new AppError(
            httpStatus.UNAUTHORIZED,
            'Invalid email or password.'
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
                    patient: {
                        create: {
                            name: googleIdTokenPayload.name,
                            email: googleIdTokenPayload.email,
                        },
                    },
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




export const AuthService = {
    registerUser,
    loginUser,
    getMe,
    refreshToken,
    googleLogIn,
    verifyEmailWithUser
}
