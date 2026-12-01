import { Role } from "../../../generated/prisma/browser"

export interface ILoginUserPayload {
    email: string
    password: string
}

export interface IRegisterUserPayload {
    name: string
    email: string
    password: string
}

export interface IRequestUser {
    userId: string
    email: string
    name: string
    role: Role
}

export interface IGoogleLogInPayload {
    idToken: string
}

export interface IForgotPasswordPayload {
    email: string
}
export interface IEmailVerifyPayload {
    email: string,
    otp: string
}
export interface IResetPasswordPayload {
    email: string,
    newPassword: string,
    otp: string
}
export interface IChangePasswordPayload {
    email: string,
    newPassword: string,
    password: string,
}