import { Router, type IRouter } from "express";
import {
  isMongoConnected,
  getFallbackStorage,
  migrateData,
} from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";

const router: IRouter = Router();

router.post("/migrate-to-mongodb", authenticate, async (_req, res) => {
  try {
    if (!isMongoConnected()) {
      return res
        .status(503)
        .json({ success: false, error: "MongoDB not connected" });
    }
    const result = await migrateData();
    return res.json(result);
  } catch (error) {
    return res.status(500).json({ error: String(error) });
  }
});

router.get("/migration-status", (_req, res) => {
  const mongoConnected = isMongoConnected();
  const storage = getFallbackStorage();
  const stats = storage.getStats();

  res.json({
    mongoConnected,
    fallbackData: stats,
    pendingMigration:
      !mongoConnected || stats.requests > 0 || stats.campaigns > 0,
  });
});

export { router, migrateData };
export default router;
