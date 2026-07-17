import { Router, type IRouter } from "express";
import { Notification, getFallbackStorage } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";

const router: IRouter = Router();

// ============================================
// PUSH TOKEN STORAGE (FallbackStorage)
// ============================================

interface PushTokenEntry {
  userId: string;
  pushToken: string;
  platform: string;
  registeredAt: string;
}

function getPushTokenStore(): Record<string, PushTokenEntry> {
  const storage = getFallbackStorage();
  if (!(storage.data as any).pushTokens) {
    (storage.data as any).pushTokens = {};
  }
  return (storage.data as any).pushTokens as Record<string, PushTokenEntry>;
}

// ============================================
// SEND PUSH NOTIFICATION VIA EXPO
// ============================================

export async function sendPushNotification(
  pushToken: string,
  title: string,
  body: string,
  data?: Record<string, any>,
): Promise<any> {
  try {
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: pushToken,
        title,
        body,
        data: data || {},
        sound: "default",
      }),
    });
    const result: any = await response.json();
    if (result.data?.status === "error") {
      console.error("[Push] Expo error:", result.data?.message);
    }
    return result;
  } catch (err) {
    console.error("[Push] Failed to send:", err);
    return null;
  }
}

// ============================================
// SEND PUSH TO MULTIPLE TOKENS
// ============================================

export async function sendPushToUser(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, any>,
): Promise<void> {
  try {
    const store = getPushTokenStore();
    const tokens = Object.values(store).filter((entry) => entry.userId === userId);
    for (const entry of tokens) {
      await sendPushNotification(entry.pushToken, title, body, data);
    }
  } catch (err) {
    console.error("[Push] sendPushToUser failed:", err);
  }
}

/* =========================
   POST /notifications/register-push
   ========================= */
router.post("/notifications/register-push", (req, res) => {
  try {
    const { userId, pushToken } = req.body;

    if (!userId || !pushToken) {
      return res
        .status(400)
        .json({ error: "Missing required fields: userId, pushToken" });
    }

    const store = getPushTokenStore();
    const key = `${userId}_${pushToken.slice(-8)}`;

    store[key] = {
      userId,
      pushToken,
      platform: req.body.platform || "unknown",
      registeredAt: new Date().toISOString(),
    };

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("[Push] Registration error:", error);
    return res.status(500).json({ error: "Failed to register push token" });
  }
});

/* =========================
   GET /notifications/push-tokens
   ========================= */
router.get("/notifications/push-tokens", authenticate, (req, res) => {
  try {
    const store = getPushTokenStore();
    const tokens = Object.values(store);
    return res.json({ data: tokens, total: tokens.length });
  } catch (error) {
    console.error("[Push] Error fetching tokens:", error);
    return res.status(500).json({ error: "Failed to fetch push tokens" });
  }
});

/* =========================
   GET ALL NOTIFICATIONS FOR USER
   ========================= */
router.get("/notifications", authenticate, async (req, res) => {
  try {
    // @ts-ignore
    const userId = req.user.id;

    const limit = parseInt(req.query.limit as string) || 50;
    const skip = parseInt(req.query.skip as string) || 0;

    const notifications = await Notification.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    return res.json(notifications);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to fetch notifications" });
  }
});

/* =========================
   MARK NOTIFICATION AS READ
   ========================= */
router.put("/notifications/:id", authenticate, async (req, res) => {
  try {
    // @ts-ignore
    const userId = req.user.id;
    const { id } = req.params;

    const notification = await Notification.findOneAndUpdate(
      { id, userId },
      { $set: { read: true } },
      { new: true },
    );

    if (!notification) {
      return res
        .status(404)
        .json({ error: "Notification not found or unauthorized" });
    }

    return res.json(notification);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to update notification" });
  }
});

export default router;
