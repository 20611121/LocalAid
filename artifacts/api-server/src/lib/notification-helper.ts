import { Notification } from "@workspace/mongodb";

export async function createNotification(data: {
  userId: string;
  type: string;
  title: string;
  message: string;
}) {
  try {
    const doc = await Notification.create({
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...data,
      read: false,
    });
    return doc;
  } catch (err) {
    if (process.env.NODE_ENV !== "production") console.error("[Notification] Failed to create:", err);
    return null;
  }
}
