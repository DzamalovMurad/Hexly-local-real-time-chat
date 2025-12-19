import { Router } from "express";
import {
  register,
  login,
  getMe,
  logout,
  searchUsers,
} from "../controllers/authController.js";
import { protect } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { registerSchema, loginSchema } from "../utils/validators.js";

const router = Router();

// Публичные маршруты
router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);

// Защищённые маршруты
router.get("/me", protect, getMe);
router.post("/logout", protect, logout);
router.get("/users/search", protect, searchUsers);

export default router;
