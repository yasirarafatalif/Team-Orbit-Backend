import * as z from "zod";

const ForgotPasswordZodSchema = z.object({
  email: z.email()
});
const EmailVerificationsZodSchema = z.object({
  email: z.email(),
  otp: z.string()
});
const ResetPasswordZodSchema = z.object({
  email: z.email(),
  newPassword: z
    .string()
    .min(8, "Password Must Minimum 8 Characters Long.")
    .regex(/[a-z]/, "Password must contain at least 1 Lowercase Letter")
    .regex(/[A-Z]/, "Password must contain at least 1 Uppercase Letter")

    .regex(/[0-9]/, "Password must contain at least 1 Number")
    .regex(/[^A-Za-z0-9]/, "Password must contain at least 1 Special Character"),
  otp: z.string().length(6),
});
const ChangePasswordZodSchema = z.object({
  email: z.email(),
  password: z.string(),
  newPassword: z
    .string()
    .min(8, "Password Must Minimum 8 Characters Long.")
    .regex(/[a-z]/, "Password must contain at least 1 Lowercase Letter")
    .regex(/[A-Z]/, "Password must contain at least 1 Uppercase Letter")

    .regex(/[0-9]/, "Password must contain at least 1 Number")
    .regex(/[^A-Za-z0-9]/, "Password must contain at least 1 Special Character"),
  otp: z.string().length(6),
});

const UserLoginZodSchema = z.object({
  email: z.email(),
  password: z.string("Please Enter Your Password")
});
const UserRegistrationsZodSchema = z.object({
  email: z.email(),
  name: z.string(),
  password: z
    .string()
    .min(8, "Password Must Minimum 8 Characters Long.")
    .regex(/[a-z]/, "Password must contain at least 1 Lowercase Letter")
    .regex(/[A-Z]/, "Password must contain at least 1 Uppercase Letter")

    .regex(/[0-9]/, "Password must contain at least 1 Number")
    .regex(/[^A-Za-z0-9]/, "Password must contain at least 1 Special Character"),
    address: z.string().optional(),
});

const GoogleLoginZodSchema= z.object({
    idToken: z.string(),
})
const RefreshTokenZodSchema= z.object({
    token: z.string(),
})





export const AuthValidation = {
  ForgotPasswordZodSchema,
  ResetPasswordZodSchema,
  EmailVerificationsZodSchema,
  UserRegistrationsZodSchema,
  UserLoginZodSchema,
  GoogleLoginZodSchema,
  RefreshTokenZodSchema,
  ChangePasswordZodSchema
};