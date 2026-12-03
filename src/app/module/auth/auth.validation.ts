
import * as z from "zod";

// Forgot Password
const ForgotPasswordZodSchema = z.object({
  body: z.object({
    email: z.email(),
  }),
});

// Email Verification
const EmailVerificationsZodSchema = z.object({
  body: z.object({
    email: z.email(),
    otp: z.string(),
  }),
});

// Reset Password
const ResetPasswordZodSchema = z.object({
  body: z.object({
    email: z.email(),
    newPassword: z
      .string()
      .min(8, "Password Must Minimum 8 Characters Long.")
      .regex(/[a-z]/, "Password must contain at least 1 Lowercase Letter")
      .regex(/[A-Z]/, "Password must contain at least 1 Uppercase Letter")
      .regex(/[0-9]/, "Password must contain at least 1 Number")
      .regex(/[^A-Za-z0-9]/, "Password must contain at least 1 Special Character"),
    otp: z.string().length(6),
  }),
});

// Change Password
const ChangePasswordZodSchema = z.object({
  body: z.object({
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
  }),
});

// User Login
const UserLoginZodSchema = z.object({
  body: z.object({
    email: z.email(),
    password: z.string(),
  }),
});

// User Registration
const UserRegistrationsZodSchema = z.object({
  body: z.object({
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
  }),
});

// Google Login
const GoogleLoginZodSchema = z.object({
  body: z.object({
    idToken: z.string(),
  }),
});

// Refresh Token
const RefreshTokenZodSchema = z.object({
  body: z.object({
    token: z.string(),
  }),
});

export const AuthValidation = {
  ForgotPasswordZodSchema,
  ResetPasswordZodSchema,
  EmailVerificationsZodSchema,
  UserRegistrationsZodSchema,
  UserLoginZodSchema,
  GoogleLoginZodSchema,
  RefreshTokenZodSchema,
  ChangePasswordZodSchema,
};
