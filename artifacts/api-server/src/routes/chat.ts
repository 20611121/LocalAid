import { Router, type IRouter } from "express";
import { ChatMessage } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";
import { success, created, error as apiError } from "../lib/response.js";
import { logger } from "../lib/logger.js";

const router: IRouter = Router();

// GET /api/chat/:taskId/messages — Get all messages for a task
router.get("/chat/:taskId/messages", authenticate, async (req, res) => {
  try {
    const taskId = req.params.taskId;
    const messages = await ChatMessage.find({ taskId }).sort({ timestamp: 1 }).lean();
    return res.json(success(messages));
  } catch (error) {
    logger.error({ err: error }, "[GET /chat/:taskId/messages] Error");
    return res.status(500).json(apiError("Failed to fetch chat messages"));
  }
});

// POST /api/chat/:taskId/messages — Send a message.
// Sender identity is always derived from the authenticated user, never
// trusted from the request body.
router.post("/chat/:taskId/messages", authenticate, async (req, res) => {
  try {
    const taskId = String(req.params.taskId);
    const { content } = req.body;

    if (!content || typeof content !== "string" || content.trim().length === 0) {
      return res.status(400).json(apiError("Content must be a non-empty string"));
    }

    const currentUser = req.user!;
    const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const message = await ChatMessage.create({
      id,
      taskId,
      senderId: currentUser.id,
      senderName: currentUser.name || "Anonymous",
      senderRole: currentUser.role,
      content: content.trim(),
      timestamp: new Date().toISOString(),
      read: false,
    });
    return res.status(201).json(created(message));
  } catch (error) {
    logger.error({ err: error }, "[POST /chat/:taskId/messages] Error");
    return res.status(500).json(apiError("Failed to send chat message"));
  }
});

// GET /api/chat/threads — Get all chat threads for a user.
// User identity and role come from the authenticated session.
router.get("/chat/threads", authenticate, async (req, res) => {
  try {
    const currentUser = req.user!;
    const userId = currentUser.id;

    const isAdmin = ["superadmin", "admin", "ngo"].includes(currentUser.role);
    const query = isAdmin ? {} : { $or: [{ senderId: userId }] };
    const allMessages = await ChatMessage.find(query).sort({ timestamp: 1 }).lean();

    const threadMap = new Map<string, any[]>();
    for (const msg of allMessages) {
      if (!threadMap.has(msg.taskId)) {
        threadMap.set(msg.taskId, []);
      }
      threadMap.get(msg.taskId)!.push(msg);
    }

    const threads = [];
    for (const [taskId, messages] of threadMap) {
      const lastMessage = messages[messages.length - 1];
      const unreadCount = messages.filter(
        (m: any) => !m.read && m.senderId !== userId,
      ).length;

      const participantMap = new Map<string, { id: string; name: string; role: string }>();
      for (const m of messages) {
        if (!participantMap.has(m.senderId)) {
          participantMap.set(m.senderId, {
            id: m.senderId,
            name: m.senderName,
            role: m.senderRole,
          });
        }
      }

      threads.push({
        taskId,
        lastMessage,
        unreadCount,
        participants: Array.from(participantMap.values()),
      });
    }

    threads.sort(
      (a, b) =>
        new Date(b.lastMessage.timestamp).getTime() -
        new Date(a.lastMessage.timestamp).getTime(),
    );

    return res.json(success(threads));
  } catch (error) {
    logger.error({ err: error }, "[GET /chat/threads] Error");
    return res.status(500).json(apiError("Failed to fetch chat threads"));
  }
});

export default router;
