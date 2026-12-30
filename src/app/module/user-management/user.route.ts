import { Router } from "express";
import { UserController } from "./user.controller";
import { auth } from "../../middleware/checkAuth";
import { Role } from "../../../generated/prisma/enums";
import { upload } from "../../lib/multer";
import { UserValidations } from "./user.validation";
import { validateRequest } from "../../middleware/validation";

const router = Router();

router.patch(
  "/profile-image",
  auth(Role.GUEST, Role.SUPER_ADMIN, Role.MANAGER, Role.MEMBER, Role.ORGANIZATION_ADMIN, Role.ORGANIZATION_OWNER),
  upload.single("profileImage"),
  UserController.uploadProfileImage,
);

router.patch(
  "/update-profile",
  auth(Role.GUEST, Role.SUPER_ADMIN, Role.MANAGER, Role.MEMBER, Role.ORGANIZATION_ADMIN, Role.ORGANIZATION_OWNER),
  validateRequest(UserValidations.UpdateUserProfileZodSchema),
  UserController.updateProfile
);



router.get(
  "/:userId",
  auth(Role.SUPER_ADMIN),
  UserController.getSingleUser
);

router.patch(
  "/:userId/status",
  auth(Role.SUPER_ADMIN),
  validateRequest(UserValidations.UpdateUserStatusZodSchema),
  UserController.updateUserStatus
);

export const UserRoutes = router;