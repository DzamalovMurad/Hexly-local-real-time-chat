import { Router } from "express";
import {
  createMessage,
  getChatMessages,
  getMessage,
  updateMessage,
  deleteMessage,
  searchMessages,
} from "../controllers/messageController.js";
import { protect } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { createMessageSchema, updateMessageSchema } from "../utils/validators.js";

const router = Router();

// Все маршруты защищены
router.use(protect);

// CRUD для сообщений
router.post("/", validate(createMessageSchema), createMessage);
router.get("/chat/:chatId", getChatMessages);
router.get("/chat/:chatId/search", searchMessages);
router.get("/:id", getMessage);
router.put("/:id", validate(updateMessageSchema), updateMessage);
router.delete("/:id", deleteMessage);

export default router;
