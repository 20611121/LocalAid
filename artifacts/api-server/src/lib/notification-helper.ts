import { Notification, User } from "@workspace/mongodb";
import { sendPushToUser } from "../routes/notifications.js";

type NotificationType =
  | "status_update"
  | "volunteer_matched"
  | "task_assigned"
  | "new_task"
  | "new_campaign"
  | "new_participant"
  | "certificate_ready"
  | "request_completed"
  | "system";

const PREF_MAP: Record<string, string> = {
  status_update: "statusUpdates",
  volunteer_matched: "newAssignments",
  task_assigned: "newAssignments",
  new_task: "newAssignments",
  new_campaign: "campaigns",
  new_participant: "campaigns",
  certificate_ready: "statusUpdates",
  request_completed: "statusUpdates",
  system: "statusUpdates",
};

export async function createNotification(data: {
  userId: string;
  type: NotificationType | string;
  title: string;
  message: string;
  data?: Record<string, any>;
}) {
  try {
    const doc = await Notification.create({
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...data,
      read: false,
    });
    return doc;
  } catch (err) {
    if (process.env.NODE_ENV !== "production")
      console.error("[Notification] Failed to create:", err);
    return null;
  }
}

export async function notifyUser(data: {
  userId: string;
  type: NotificationType | string;
  title: string;
  message: string;
  data?: Record<string, any>;
  push?: boolean;
  pushTitle?: string;
  pushBody?: string;
}) {
  const { userId, type, title, message, data: notifData, push } = data;

  try {
    const user = await User.findOne({ id: userId }).lean();
    const prefs = (user as any)?.notificationPrefs;
    const prefKey = PREF_MAP[type] || "statusUpdates";

    const inAppEnabled = prefs ? prefs[prefKey] !== false : true;
    const pushEnabled = prefs ? prefs[prefKey] !== false : true;

    if (inAppEnabled) {
      await createNotification({ userId, type, title, message, data: notifData });
    }

    if (push && pushEnabled) {
      await sendPushToUser(
        userId,
        data.pushTitle || title,
        data.pushBody || message,
        notifData,
      );
    }
  } catch (err) {
    console.error("[notifyUser] Error:", err);
  }
}
