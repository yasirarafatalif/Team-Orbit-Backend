import { Router } from 'express'
import { Role } from '../../../generated/prisma/enums'
import { auth } from '../../middleware/checkAuth'
import { AuthController } from './auth.controller'
import { validateRequest } from '../../middleware/validation'
import { AuthValidation } from './auth.validation'

const router = Router()

router.post('/register',
    validateRequest(AuthValidation.UserRegistrationsZodSchema),
    AuthController.registerUser)
router.post('/login',
    validateRequest(AuthValidation.UserLoginZodSchema),
    AuthController.loginUser)
router.patch(
    "/change-password",
    auth(Role.GUEST, Role.SUPER_ADMIN, Role.MANAGER, Role.MEMBER, Role.ORGANIZATION_ADMIN, Role.ORGANIZATION_OWNER),
    validateRequest(AuthValidation.ChangePasswordZodSchema),
    AuthController.changePassword,
);
router.post(
    "/verify-email",
    validateRequest(AuthValidation.EmailVerificationsZodSchema),
    AuthController.verifyUser,
);
router.post(
    "/forget-password",
    validateRequest(AuthValidation.ForgotPasswordZodSchema),
    AuthController.forgetPassword,
);
router.post(
    "/reset-password",
    validateRequest(AuthValidation.ResetPasswordZodSchema),
    AuthController.resetPassword,
);
router.get(
    '/me',
    auth(Role.GUEST, Role.SUPER_ADMIN, Role.MANAGER, Role.MEMBER, Role.ORGANIZATION_ADMIN, Role.ORGANIZATION_OWNER),
    AuthController.getMe,
)
router.post("/google",
    validateRequest(AuthValidation.GoogleLoginZodSchema),
    AuthController.googleLogIn
);

router.post('/refresh-token',
    validateRequest(AuthValidation.RefreshTokenZodSchema),
    AuthController.refreshToken);

export const AuthRoutes = router
