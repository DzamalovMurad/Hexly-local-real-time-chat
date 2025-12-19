import { Router } from "express";
import {
  createChat,
  getChats,
  getChat,
  updateChat,
  deleteChat,
  addMember,
  removeMember,
  getMembers,
} from "../controllers/chatController.js";
import { protect } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { createChatSchema, updateChatSchema, addMemberSchema } from "../utils/validators.js";

const router = Router();

// Все маршруты защищены
router.use(protect);

// CRUD для чатов
router.post("/", validate(createChatSchema), createChat);
router.get("/", getChats);
router.get("/:id", getChat);
router.put("/:id", validate(updateChatSchema), updateChat);
router.delete("/:id", deleteChat);

// Управление участниками
router.get("/:id/members", getMembers);
router.post("/:id/members", validate(addMemberSchema), addMember);
router.delete("/:id/members/:userId", removeMember);

export default router;
