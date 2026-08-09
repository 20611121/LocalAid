import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    displayId: { type: String, unique: true, sparse: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    username: { type: String, unique: true, sparse: true },
    role: {
      type: String,
      required: true,
      enum: ["citizen", "volunteer", "ngo", "admin", "superadmin"],
    },
    passwordHash: { type: String, required: true },
    phone: { type: String, required: true, unique: true },
    avatar: String,
    isVerified: { type: Boolean, default: false },
    accountStatus: {
      type: String,
      enum: ["active", "inactive", "suspended"],
      default: "active",
    },
    suspendedBy: String,
    suspendedAt: String,
    suspensionReason: String,
    location: {
      lat: Number,
      lng: Number,
      address: String,
      district: String,
    },
    notificationPrefs: {
      statusUpdates: { type: Boolean, default: true },
      newAssignments: { type: Boolean, default: true },
      campaigns: { type: Boolean, default: true },
      digest: { type: Boolean, default: false },
    },
    privacy: {
      showActivity: { type: Boolean, default: true },
      dataSharing: { type: Boolean, default: false },
      locationVisible: { type: Boolean, default: true },
    },
    skills: [String],
    completedTaskCount: { type: Number, default: 0 },
    totalHoursContributed: { type: Number, default: 0 },
    rating: { type: Number, default: 0 },
  },
  { timestamps: true },
);

const RequestSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    citizenId: { type: String, required: true },
    citizenName: String,
    title: { type: String, required: true },
    description: { type: String, required: true },
    category: { type: String, required: true },
    urgency: { type: Number, default: 3 },
    status: { type: String, default: "submitted" },
    completedAt: String,
    finishedAt: String,
    district: String,
    address: String,
    location: {
      address: String,
      district: String,
      lat: Number,
      lng: Number,
    },
    photos: [String],
    assignedVolunteerId: String,
    assignedNgoId: String,
    allowReassign: { type: Boolean, default: false },
    timeline: [
      {
        status: String,
        timestamp: String,
        note: String,
      },
    ],
  },
  { timestamps: true },
);

const CampaignSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    ngoId: { type: String, required: true },
    ngoName: String,
    title: { type: String, required: true },
    description: { type: String, required: true },
    category: String,
    status: { type: String, default: "draft" },
    finishedAt: String,
    completedAt: String,
    tags: [String],
    district: String,
    location: {
      address: String,
      district: String,
      lat: Number,
      lng: Number,
    },
    eventDate: String,
    maxVolunteers: { type: Number, default: 10 },
    registeredCount: { type: Number, default: 0 },
    participants: [
      {
        userId: String,
        name: String,
        role: String,
        joinedAt: String,
      },
    ],
    photos: [String],
  },
  { timestamps: true },
);

const NotificationSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    type: { type: String, default: "system" },
    title: { type: String, required: true },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
    data: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true },
);

const ChatMessageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    taskId: { type: String, required: true },
    senderId: { type: String, required: true },
    senderName: { type: String, required: true },
    senderRole: { type: String, required: true },
    content: { type: String, required: true },
    timestamp: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const PushTokenSchema = new mongoose.Schema(
  {
    token: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    platform: { type: String, default: "unknown" },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: true },
);

NotificationSchema.index({ userId: 1, createdAt: -1 });
NotificationSchema.index({ userId: 1, read: 1 });

UserSchema.index({ role: 1 });
UserSchema.index({ role: 1, createdAt: -1 });
UserSchema.index({ accountStatus: 1 });

RequestSchema.index({ status: 1 });
RequestSchema.index({ status: 1, createdAt: -1 });
RequestSchema.index({ citizenId: 1 });
RequestSchema.index({ citizenId: 1, createdAt: -1 });
RequestSchema.index({ assignedVolunteerId: 1 });
RequestSchema.index({ assignedVolunteerId: 1, createdAt: -1 });

CampaignSchema.index({ status: 1 });
CampaignSchema.index({ status: 1, eventDate: 1 });
CampaignSchema.index({ ngoId: 1, createdAt: -1 });
CampaignSchema.index({ "participants.userId": 1 });

ChatMessageSchema.index({ taskId: 1 });
ChatMessageSchema.index({ taskId: 1, timestamp: 1 });
ChatMessageSchema.index({ senderId: 1 });
ChatMessageSchema.index({ timestamp: 1 });

PushTokenSchema.index({ userId: 1 });
PushTokenSchema.index({ token: 1 });

export const User = mongoose.model("User", UserSchema);
export const Request = mongoose.model("Request", RequestSchema);
export const Campaign = mongoose.model("Campaign", CampaignSchema);
export const Notification = mongoose.model("Notification", NotificationSchema);
export const ChatMessage = mongoose.model("ChatMessage", ChatMessageSchema);
export const PushToken = mongoose.model("PushToken", PushTokenSchema);
