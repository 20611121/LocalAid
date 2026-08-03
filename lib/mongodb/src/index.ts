import mongoose from "mongoose";
import {
  User as MongoUser,
  Request as MongoRequest,
  Campaign as MongoCampaign,
  Notification as MongoNotification,
  ChatMessage as MongoChatMessage,
  PushToken as MongoPushToken,
} from "./schema/index.js";

mongoose.set("bufferCommands", false);

export async function connectDB(): Promise<boolean> {
  const uri = process.env.MONGODB_ATLAS_URI || process.env.MONGODB_URI;
  if (!uri) {
    console.error("[MongoDB] No MONGODB_URI configured");
    return false;
  }
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 15000,
      connectTimeoutMS: 10000,
      maxPoolSize: 10,
      minPoolSize: 2,
      retryWrites: true,
      retryReads: true,
    });
    console.log("[MongoDB] Connected successfully");
    return true;
  } catch (err) {
    console.error("[MongoDB] Connection failed:", err);
    return false;
  }
}

export function isMongoConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export const User = MongoUser;
export const Request = MongoRequest;
export const Campaign = MongoCampaign;
export const Notification = MongoNotification;
export const ChatMessage = MongoChatMessage;
export const PushToken = MongoPushToken;
