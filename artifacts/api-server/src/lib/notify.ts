import { realtimeManager } from "./realtime.js";

export function notifyRequestUpdate(request: any) {
  realtimeManager.broadcast("request", request.deleted ? "deleted" : "updated", request);
}

export function notifyCampaignUpdate(campaign: any) {
  realtimeManager.broadcast("campaign", campaign.deleted ? "deleted" : "updated", campaign);
}

export function notifyUserUpdate(user: any) {
  realtimeManager.broadcast("user", user.deleted ? "deleted" : "updated", user);
}

export function notifyNewActivity(activity: any) {
  realtimeManager.broadcast("activity", "new", activity);
}
