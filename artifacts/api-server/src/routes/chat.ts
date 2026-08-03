import { Router, type IRouter } from "express";
import { ChatMessage } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";
import { success, created, error as apiError } from "../lib/response.js";

const router: IRouter = Router();

// GET /api/chat/:taskId/messages — Get all messages for a task
router.get("/chat/:taskId/messages", authenticate, async (req, res) => {
  try {
    const { taskId } = req.params;
    const messages = await ChatMessage.find({ taskId }).sort({ timestamp: 1 }).lean();
    return res.json(success(messages));
  } catch {
    return res.status(500).json(apiError("Failed to fetch chat messages"));
  }
});

// POST /api/chat/:taskId/messages — Send a message
router.post("/chat/:taskId/messages", authenticate, async (req, res) => {
  try {
    const { taskId } = req.params;
    const { senderId, senderName, senderRole, content } = req.body;

    if (!senderId || !senderName || !senderRole || !content) {
      return res.status(400).json(apiError("Missing required fields: senderId, senderName, senderRole, content"));
    }

    if (typeof content !== "string" || content.trim().length === 0) {
      return res.status(400).json(apiError("Content must be a non-empty string"));
    }

    const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const message = await ChatMessage.create({
      id,
      taskId,
      senderId,
      senderName,
      senderRole,
      content: content.trim(),
      timestamp: new Date().toISOString(),
      read: false,
    });
    return res.status(201).json(created(message));
  } catch {
    return res.status(500).json(apiError("Failed to send chat message"));
  }
});

// GET /api/chat/threads — Get all chat threads for a user
router.get("/chat/threads", authenticate, async (req, res) => {
  try {
    const { userId, role } = req.query;

    if (!userId) {
      return res.status(400).json(apiError("userId query parameter is required"));
    }

    const isAdmin = role === "superadmin" || role === "admin" || role === "ngo";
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
  } catch {
    return res.status(500).json(apiError("Failed to fetch chat threads"));
  }
});

export default router;
