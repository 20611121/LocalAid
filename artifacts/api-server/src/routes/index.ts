import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import usersRouter from "./users.js";
import authRouter from "./auth.js";
import requestsRouter from "./requests.js";
import campaignsRouter from "./campaigns.js";
import notificationsRouter from "./notifications.js";
import dashboardRouter from "./dashboard.js";
import migrationRouter from "./migration.js";
import adminEngagementRouter from "./admin-engagement.js";
import analyticsRouter from "./analytics.js";
import docsRouter from "./docs.js";
import assignmentsRouter from "./assignments.js";
import taskRoutingRouter from "./task-routing.js";
import reportsRouter from "./reports.js";
import chatRouter from "./chat.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(docsRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(requestsRouter);
router.use(campaignsRouter);
router.use(notificationsRouter);
router.use(dashboardRouter);
router.use(migrationRouter);
router.use(adminEngagementRouter);
router.use(analyticsRouter);
router.use(assignmentsRouter);
router.use(taskRoutingRouter);
router.use(reportsRouter);
router.use(chatRouter);

export default router;
