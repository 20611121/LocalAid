export * from "../../../lib/types";

export type RequestStatus =
  | "submitted"
  | "accepted"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "FINISHED";
export type CampaignStatus =
  "draft" | "published" | "ongoing" | "completed" | "cancelled" | "FINISHED";
