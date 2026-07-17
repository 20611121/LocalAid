import { wsManager } from "./websocket.js";

export function notifyTaskUpdate(task: any) {
  wsManager.broadcastAll("task_updated", { task });
}

export function notifyRequestUpdate(request: any) {
  wsManager.broadcastAll("request_updated", { request });
}

export function notifyCampaignUpdate(campaign: any) {
  wsManager.broadcastAll("campaign_updated", { campaign });
}

export function notifyUserUpdate(user: any) {
  wsManager.broadcastAll("user_updated", { user });
}

export function notifyNewActivity(activity: any) {
  wsManager.broadcast("dashboard", "new_activity", { activity });
}
