import { Router, type IRouter } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { isMongoConnected } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";
import { success } from "../lib/response.js";

const router: IRouter = Router();

const HealthCheckResponse = z.object({ status: z.string() });

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(success(data));
});

router.get("/ready", (_req, res) => {
  const mongoConnected = isMongoConnected();
  const ready = mongoConnected;
  res.status(ready ? 200 : 503).json(success({
    status: ready ? "ready" : "degraded",
    mongodb: mongoConnected ? "connected" : "using fallback",
  }));
});

router.get("/health", (_req, res) => {
  const mongoConnected = isMongoConnected();
  res.json(success({
    status: "ok",
    serverTime: new Date().toISOString(),
    environment: {
      NODE_ENV: process.env.NODE_ENV,
      PORT: process.env.PORT,
      API_URL: process.env.API_URL || `http://localhost:${process.env.PORT || 4000}/api`,
    },
    mongodb: {
      isConnected: mongoConnected,
      mongooseState: mongoose.connection.readyState,
      stateDescription: getMongooseStateDescription(mongoose.connection.readyState),
    },
  }));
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

router.get("/debug/mongo-status", authenticate, (_req, res) => {
  res.json(success({
    isMongoConnected: isMongoConnected(),
    mongooseReadyState: mongoose.connection.readyState,
  }));
});

export default router;
