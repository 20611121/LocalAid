import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import rateLimit from "express-rate-limit";
import cookieParser from "cookie-parser";
// Using body-parser directly instead of express.json() because
// Express 5.2.1 resolves to a pnpm-isolated copy that doesn't parse
import bodyParser from "body-parser";
import path from "path";
import router from "./routes/index.js";
import { logger } from "./lib/logger.js";

const app: Express = express();

app.use(bodyParser.json({ limit: "10mb" }));
app.use(bodyParser.urlencoded({ extended: true, limit: "10mb" }));

const allowedOrigins = (process.env.CORS_ORIGINS || "*")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  }),
);
app.use(helmet());

// ============================================================
// RATE LIMITING MIDDLEWARE — active in ALL environments
// ============================================================

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  handler: (_req, res) => {
    res
      .status(429)
      .json({ error: "Too many login attempts, please try again later" });
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: process.env.NODE_ENV === "production" ? 100 : 500,
  handler: (_req, res) => {
    res
      .status(429)
      .json({ error: "Too many requests, please try again later" });
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(cookieParser());

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use("/uploads", express.static(path.resolve("uploads")));

// Apply global rate limiting to all API routes
app.use("/api", apiLimiter);

// Apply stricter rate limiting to login endpoint
app.post("/api/auth/login", loginLimiter);

app.use("/api", router);

export default app;
