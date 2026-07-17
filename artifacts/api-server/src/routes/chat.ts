import { Router, type IRouter } from "express";
import { getFallbackStorage } from "@workspace/mongodb";

const router: IRouter = Router();

interface ChatMessage {
  id: string;
  taskId: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  content: string;
  timestamp: string;
  read: boolean;
}

interface ChatThread {
  taskId: string;
  lastMessage: ChatMessage;
  unreadCount: number;
  participants: Array<{ id: string; name: string; role: string }>;
}

function getChatStore(): Record<string, ChatMessage> {
  const storage = getFallbackStorage();
  if (!(storage.data as any).chatMessages) {
    (storage.data as any).chatMessages = {};
  }
  return (storage.data as any).chatMessages as Record<string, ChatMessage>;
}

// GET /api/chat/:taskId/messages — Get all messages for a task
router.get("/chat/:taskId/messages", (req, res) => {
  try {
    const { taskId } = req.params;
    const store = getChatStore();
    const messages = Object.values(store)
      .filter((msg) => msg.taskId === taskId)
      .sort(
        (a, b) =>
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      );
    return res.json({ data: messages });
  } catch (error) {
    return res.status(500).json({ error: "Failed to fetch chat messages" });
  }
});

// POST /api/chat/:taskId/messages — Send a message
router.post("/chat/:taskId/messages", (req, res) => {
  try {
    const { taskId } = req.params;
    const { senderId, senderName, senderRole, content } = req.body;

    if (!senderId || !senderName || !senderRole || !content) {
      return res.status(400).json({ error: "Missing required fields: senderId, senderName, senderRole, content" });
    }

    if (typeof content !== "string" || content.trim().length === 0) {
      return res.status(400).json({ error: "Content must be a non-empty string" });
    }

    const store = getChatStore();
    const message: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      taskId,
      senderId,
      senderName,
      senderRole,
      content: content.trim(),
      timestamp: new Date().toISOString(),
      read: false,
    };

    store[message.id] = message;
    return res.status(201).json(message);
  } catch (error) {
    return res.status(500).json({ error: "Failed to send chat message" });
  }
});

// GET /api/chat/threads — Get all chat threads for a user
router.get("/chat/threads", (req, res) => {
  try {
    const { userId, role } = req.query;

    if (!userId) {
      return res.status(400).json({ error: "userId query parameter is required" });
    }

    const store = getChatStore();
    const allMessages = Object.values(store);
    const userMessages = allMessages.filter(
      (msg) =>
        msg.senderId === userId ||
        (role === "superadmin" || role === "admin" || role === "ngo"),
    );

    // Group messages by taskId
    const threadMap = new Map<string, ChatMessage[]>();
    for (const msg of userMessages) {
      if (!threadMap.has(msg.taskId)) {
        threadMap.set(msg.taskId, []);
      }
      threadMap.get(msg.taskId)!.push(msg);
    }

    const threads: ChatThread[] = [];
    for (const [taskId, messages] of threadMap) {
      messages.sort(
        (a, b) =>
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      );

      const lastMessage = messages[messages.length - 1];
      const unreadCount = messages.filter(
        (m) => !m.read && m.senderId !== userId,
      ).length;

      // Collect unique participants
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

    // Sort threads by most recent message
    threads.sort(
      (a, b) =>
        new Date(b.lastMessage.timestamp).getTime() -
        new Date(a.lastMessage.timestamp).getTime(),
    );

    return res.json({ data: threads });
  } catch (error) {
    return res.status(500).json({ error: "Failed to fetch chat threads" });
  }
});

export default router;
