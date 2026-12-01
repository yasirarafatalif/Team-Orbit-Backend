import { Router } from 'express'
import { Role } from '../../../generated/prisma/enums'
import { auth } from '../../middleware/checkAuth'
import { AuthController } from './auth.controller'

const router = Router()

router.post('/register', AuthController.registerUser)
router.post('/login', AuthController.loginUser)
router.post(
    "/verify-email",
    // validateRequest(UserValidation.EmailVerificationsZodSchema),
    AuthController.verifyPatient,
);
router.get(
    '/me',
    auth(Role.GUEST, Role.SUPER_ADMIN, Role.MANAGER, Role.MEMBER, Role.ORGANIZATION_ADMIN, Role.ORGANIZATION_OWNER),
    AuthController.getMe,
)
router.post("/google", AuthController.googleLogIn);
router.post('/refresh-token', AuthController.refreshToken)
export const AuthRoutes = router
