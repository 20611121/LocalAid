import { Router, type IRouter } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import {
  getFallbackStorage,
  isMongoConnected,
  getConnectionStatus,
} from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";

const router: IRouter = Router();

const HealthCheckResponse = z.object({ status: z.string() });

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

router.get("/ready", (_req, res) => {
  const mongoConnected = isMongoConnected();
  const ready = mongoConnected;
  res.status(ready ? 200 : 503).json({
    status: ready ? "ready" : "degraded",
    mongodb: mongoConnected ? "connected" : "using fallback",
    timestamp: new Date().toISOString(),
  });
});

router.get("/health", (_req, res) => {
  const mongoConnected = isMongoConnected();
  const connStatus = getConnectionStatus();
  const storage = getFallbackStorage();
  const stats = storage.getStats();

  const response = {
    status: "ok",
    serverTime: new Date().toISOString(),
    environment: {
      NODE_ENV: process.env.NODE_ENV,
      PORT: process.env.PORT,
      API_URL: `http://localhost:${process.env.PORT || 4000}/api`,
    },
    mongodb: {
      isConnected: mongoConnected,
      status: mongoConnected ? "✅ connected" : "⚠️  using fallback storage",
      mongooseState: mongoose.connection.readyState,
      stateDescription: getMongooseStateDescription(
        mongoose.connection.readyState,
      ),
    },
    dualStorage: {
      atlas: connStatus.atlas ? "✅ connected" : "❌ disconnected",
      fallback: "✅ ready",
    },
    dataStorage: {
      requests: stats.requests,
      campaigns: stats.campaigns,
      users: stats.users,
      volunteers: stats.volunteers,
      notifications: stats.notifications,
      totalRecords:
        stats.requests +
        stats.campaigns +
        stats.users +
        stats.volunteers +
        stats.notifications,
    },
    fallbackStorage: {
      lastSync: stats.lastSync
        ? new Date(stats.lastSync).toISOString()
        : "never synced",
      lastSuccessfulSync: stats.lastSuccessfulSync
        ? new Date(stats.lastSuccessfulSync).toISOString()
        : "never synced",
      pendingOperations: stats.pendingOperations,
      failedOperations: stats.failedOperations,
      queueSize: stats.queueSize,
      databaseStatus: stats.databaseStatus,
      offlineStatus: stats.offlineStatus,
      syncState: stats.syncState,
      dataLocation: "data/fallback-storage.json",
    },
    diagnostics: {
      recommendation: getRecommendation(connStatus),
    },
  };

  res.json(response);
});

function getMongooseStateDescription(state: number): string {
  const descriptions: Record<number, string> = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  return descriptions[state] || "unknown";
}

function getRecommendation(connStatus: any): string {
  if (connStatus.atlas) {
    return "✅ Atlas connected and operational";
  }
  return "⚠️  MongoDB not connected - using fallback storage";
}

// Debug endpoint - view all stored data
router.get("/debug/storage", authenticate, (_req, res) => {
  const storage = getFallbackStorage();
  const allData = storage.exportAll();
  res.json({
    requests: allData.requests,
    campaigns: allData.campaigns,
    users: allData.users,
    volunteers: allData.volunteers,
    notifications: allData.notifications,
    meta: storage.getStats(),
  });
});

router.get("/debug/mongo-status", authenticate, (_req, res) => {
  const connected = isMongoConnected();
  const connStatus = getConnectionStatus();
  res.json({
    isMongoConnected: connected,
    dualStorage: connStatus,
    mongooseReadyState: mongoose.connection.readyState,
    timestamp: new Date().toISOString(),
  });
});

export default router;
