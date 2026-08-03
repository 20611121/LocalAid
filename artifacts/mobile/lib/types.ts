export interface Request {
  id: string;
  citizenId: string;
  citizenName: string;
  title: string;
  description: string;
  category: RequestCategory;
  urgency: number;
  status: RequestStatus;
  district?: string;
  address?: string;
  location?: {
    address?: string;
    district?: string;
    lat?: number;
    lng?: number;
  };
  photos?: string[];
  assignedVolunteerId?: string;
  assignedNgoId?: string;
  citizenRating?: number;
  allowReassign?: boolean;
  timeline: Array<{
    status: string;
    timestamp: string;
    note?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface Campaign {
  id: string;
  ngoId: string;
  ngoName: string;
  title: string;
  description: string;
  category?: string;
  status: CampaignStatus;
  tags?: string[];
  district?: string;
  location?: {
    address?: string;
    district?: string;
    lat?: number;
    lng?: number;
  };
  eventDate?: string;
  maxVolunteers?: number;
  registeredCount?: number;
  participants?: Array<{
    userId: string;
    name: string;
    role: "citizen" | "volunteer";
    joinedAt: string;
    status?: string;
  }>;
  photos?: string[];
  createdAt: string;
}

export interface Volunteer {
  id: string;
  name: string;
  email?: string;
  avatar?: string;
  skills?: string[];
  completedTaskCount?: number;
  totalHoursContributed?: number;
  rating?: number;
  isVerifiedByNGO?: boolean;
  badges?: string[];
  district?: string;
  location?: { district?: string };
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  data?: Record<string, string>;
  createdAt: string;
}

export type RequestCategory =
  | "elderly_care"
  | "emergency"
  | "blood_donation"
  | "welfare"
  | "food"
  | "medical"
  | "shelter"
  | "education"
  | "other";

export type RequestStatus =
  | "submitted"
  | "accepted"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "FINISHED"
  | "resolved";

export type CampaignStatus =
  | "draft"
  | "published"
  | "ongoing"
  | "active"
  | "completed"
  | "cancelled"
  | "FINISHED";
