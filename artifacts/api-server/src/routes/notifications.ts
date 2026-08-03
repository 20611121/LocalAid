import { Router, type IRouter } from "express";
import { Notification, PushToken } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";
import { authorizeSuperAdmin } from "../middlewares/authorize.js";
import { success, error as apiError } from "../lib/response.js";

const router: IRouter = Router();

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

    // Remove invalid tokens
    if (result.data?.status === "error") {
      const msg = result.data?.message || "";
      if (
        msg.includes("DeviceNotRegistered") ||
        msg.includes("InvalidCredentials") ||
        msg.includes("MessageTooLong")
      ) {
        console.warn(`[Push] Removing invalid token: ${pushToken.slice(0, 20)}...`);
        await PushToken.deleteOne({ token: pushToken }).catch(() => {});
      } else {
        console.error("[Push] Expo error:", msg);
      }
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
    const tokens = await PushToken.find({ userId }).lean();
    for (const entry of tokens) {
      await sendPushNotification(entry.token, title, body, data);
    }
  } catch (err) {
    console.error("[Push] sendPushToUser failed:", err);
  }
}

/* =========================
   POST /notifications/register-push
   Now requires authentication
   ========================= */
router.post("/notifications/register-push", authenticate, async (req, res) => {
  try {
    const userId = req.user!.id;
    const { pushToken, platform } = req.body;

    if (!pushToken) {
      return res.status(400).json(apiError("Missing required field: pushToken"));
    }

    await PushToken.findOneAndUpdate(
      { token: pushToken },
      {
        token: pushToken,
        userId,
        platform: platform || "unknown",
        createdAt: new Date().toISOString(),
      },
      { upsert: true, new: true },
    );

    return res.status(200).json(success(true));
  } catch (error) {
    console.error("[Push] Registration error:", error);
    return res.status(500).json(apiError("Failed to register push token"));
  }
});

/* =========================
   GET /notifications/push-tokens
   Superadmin only — prevents token leak
   ========================= */
router.get(
  "/notifications/push-tokens",
  authenticate,
  authorizeSuperAdmin(),
  async (_req, res) => {
    try {
      const tokens = await PushToken.find({}).lean();
      return res.json(success({ data: tokens, total: tokens.length }));
    } catch (error) {
      console.error("[Push] Error fetching tokens:", error);
      return res.status(500).json(apiError("Failed to fetch push tokens"));
    }
  },
);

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

    return res.json(success(notifications));
  } catch (error) {
    console.error(error);
    return res.status(500).json(apiError("Failed to fetch notifications"));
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
        .json(apiError("Notification not found or unauthorized"));
    }

    return res.json(success(notification));
  } catch (error) {
    console.error(error);
    return res.status(500).json(apiError("Failed to update notification"));
  }
});

/* =========================
   PATCH /notifications/mark-all-read
   Bulk mark all as read
   ========================= */
router.patch("/notifications/mark-all-read", authenticate, async (req, res) => {
  try {
    // @ts-ignore
    const userId = req.user.id;

    const result = await Notification.updateMany(
      { userId, read: false },
      { $set: { read: true } },
    );

    return res.json(
      success({
        message: "All notifications marked as read",
        modifiedCount: result.modifiedCount,
      }),
    );
  } catch (error) {
    console.error("[PATCH /notifications/mark-all-read] Error:", error);
    return res.status(500).json(apiError("Failed to mark all as read"));
  }
});

/* =========================
   DELETE /notifications/:id
   ========================= */
router.delete("/notifications/:id", authenticate, async (req, res) => {
  try {
    // @ts-ignore
    const userId = req.user.id;
    const { id } = req.params;

    const deleted = await Notification.findOneAndDelete({ id, userId });
    if (!deleted) {
      return res
        .status(404)
        .json(apiError("Notification not found or unauthorized"));
    }

    return res.json(success(null, "Notification deleted"));
  } catch (error) {
    console.error("[DELETE /notifications/:id] Error:", error);
    return res.status(500).json(apiError("Failed to delete notification"));
  }
});

export default router;
