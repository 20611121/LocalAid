import { Router, type IRouter } from "express";
import { isMongoConnected } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";
import { success } from "../lib/response.js";

const router: IRouter = Router();

router.post("/migrate-to-mongodb", authenticate, async (_req, res) => {
  return res.json(success({ message: "Migration not needed — using MongoDB directly" }));
});

router.get("/migration-status", (_req, res) => {
  res.json(success({
    mongoConnected: isMongoConnected(),
    usingMongoDB: true,
    migrationComplete: true,
  }));
});

export { router };
export default router;
