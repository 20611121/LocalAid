import { Router, type IRouter } from "express";
import { Campaign, Request as AidRequest, User } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";
import { authorizeNgoAdmin } from "../middlewares/authorize.js";
import { formatUserDisplayId, withDisplayId } from "../lib/display-id.js";

const router: IRouter = Router();

const toInt = (value: unknown, fallback: number) => {
  const parsed = parseInt(String(value || ""), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const userSafeFields =
  "id displayId name email phone role location isVerified createdAt completedTaskCount totalHoursContributed";

function points(user: any) {
  return (
    (user?.completedTaskCount || 0) * 100 +
    (user?.totalHoursContributed || 0) * 5
  );
}

function participantStatus(participant: any) {
  return participant.status || "joined";
}

function mapUser(user: any) {
  if (!user) return null;
  return withDisplayId({
    id: user.id,
    displayId: user.displayId,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    location: user.location,
    isVerified: user.isVerified,
    createdAt: user.createdAt,
    completedTaskCount: user.completedTaskCount,
    totalHoursContributed: user.totalHoursContributed,
  });
}

router.get(
  "/admin/campaign-participants",
  authenticate,
  authorizeNgoAdmin(),
  async (req, res) => {
    try {
      const page = toInt(req.query.page, 1);
      const limit = Math.min(toInt(req.query.limit, 20), 100);
      const search = String(req.query.search || "")
        .trim()
        .toLowerCase();
      const role = String(req.query.role || "all");
      const campaignId = String(req.query.campaignId || "all");
      const sort = String(req.query.sort || "desc") === "asc" ? 1 : -1;

      const campaignQuery: any = {};
      if (campaignId !== "all") campaignQuery.id = campaignId;

      const campaigns = await Campaign.find(campaignQuery)
        .select(
          "id title ngoId ngoName participants registeredCount maxVolunteers",
        )
        .lean();
      const participantRows: Array<{ campaign: any; participant: any }> =
        campaigns.flatMap((campaign: any) =>
          (campaign.participants || []).map((participant: any) => ({
            campaign,
            participant,
          })),
        );

      const userIds = [
        ...new Set(
          participantRows.map((row) => row.participant.userId).filter(Boolean),
        ),
      ];
      const users = await User.find({ id: { $in: userIds } })
        .select(userSafeFields)
        .lean();
      const userMap = new Map<string, any>(
        users.map((user: any) => [user.id, user]),
      );

      let rows = participantRows.map(({ campaign, participant }) => {
        const user = userMap.get(participant.userId);
        return {
          campaignId: campaign.id,
          campaignTitle: campaign.title,
          campaignParticipantCount: campaign.registeredCount || 0,
          userId: participant.userId,
          displayId: formatUserDisplayId(user || participant),
          fullName: user?.name || participant.name || "Unknown user",
          role: user?.role || participant.role,
          email: user?.email || "",
          phone: user?.phone || "",
          joinDate: participant.joinedAt,
          status: participantStatus(participant),
        };
      });

      if (role !== "all") rows = rows.filter((row) => row.role === role);
      if (search) {
        rows = rows.filter((row) =>
          [
            row.campaignTitle,
            row.displayId,
            row.userId,
            row.fullName,
            row.email,
            row.phone,
            row.role,
          ].some((value) =>
            String(value || "")
              .toLowerCase()
              .includes(search),
          ),
        );
      }
      rows.sort(
        (a, b) =>
          (new Date(a.joinDate || 0).getTime() -
            new Date(b.joinDate || 0).getTime()) *
          sort,
      );

      const total = rows.length;
      const start = (page - 1) * limit;
      return res.json({
        data: rows.slice(start, start + limit),
        meta: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
        campaigns: campaigns.map((campaign: any) => ({
          id: campaign.id,
          title: campaign.title,
          ngoName: campaign.ngoName,
          totalParticipants: campaign.registeredCount || 0,
          maxVolunteers: campaign.maxVolunteers || 0,
        })),
      });
    } catch (error) {
      console.error("[GET /admin/campaign-participants] Error:", error);
      return res
        .status(500)
        .json({ error: "Failed to fetch campaign participants" });
    }
  },
);

router.get(
  "/admin/request-engagement",
  authenticate,
  authorizeNgoAdmin(),
  async (req, res) => {
    try {
      const page = toInt(req.query.page, 1);
      const limit = Math.min(toInt(req.query.limit, 20), 100);
      const search = String(req.query.search || "")
        .trim()
        .toLowerCase();
      const status = String(req.query.status || "all");

      const query: any = {};
      if (status !== "all") {
        if (status === "submitted" || status === "pending") {
          query.status = { $in: ["submitted", "in_progress", "accepted", "assigned"] };
        } else if (status === "resolved") {
          query.status = { $in: ["completed", "resolved", "FINISHED"] };
        } else {
          query.status = status;
        }
      }

      if (search) {
        query.$or = [
          { id: { $regex: search, $options: "i" } },
          { title: { $regex: search, $options: "i" } },
          { citizenName: { $regex: search, $options: "i" } },
          { category: { $regex: search, $options: "i" } },
        ];
      }

      const [requests, total] = await Promise.all([
        AidRequest.find(query)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        AidRequest.countDocuments(query),
      ]);

      const userIds = [
        ...new Set(
          requests.flatMap((request: any) =>
            [request.citizenId, request.assignedVolunteerId].filter(Boolean),
          ),
        ),
      ];
      const users = await User.find({ id: { $in: userIds } })
        .select(userSafeFields)
        .lean();
      const userMap = new Map(users.map((user: any) => [user.id, user]));

      const data = requests.map((request: any) => {
        const citizen = mapUser(userMap.get(request.citizenId));
        const volunteer = mapUser(userMap.get(request.assignedVolunteerId));
        const accepted = (request.timeline || []).find((entry: any) =>
          ["accepted", "assigned"].includes(entry.status),
        );
        const completed = (request.timeline || []).find((entry: any) =>
          ["completed", "resolved"].includes(entry.status),
        );
        const volunteerHistory = (request.timeline || [])
          .filter((entry: any) =>
            [
              "accepted",
              "assigned",
              "in_progress",
              "completed",
              "resolved",
              "cancelled",
            ].includes(entry.status),
          )
          .map((entry: any) => ({
            volunteerName:
              volunteer?.name || request.assignedVolunteerId || "Unassigned",
            action: entry.note || entry.status,
            status: entry.status,
            timestamp: entry.timestamp,
          }));

        return {
          id: request.id,
          title: request.title,
          description: request.description,
          category: request.category,
          status: request.status,
          priority: request.urgency,
          createdAt: request.createdAt,
          citizen,
          assignedVolunteer: volunteer,
          acceptedVolunteer: volunteer,
          volunteerStatus: volunteer ? request.status : "unassigned",
          acceptedAt: accepted?.timestamp || null,
          completedAt: completed?.timestamp || null,
          volunteerHistory,
        };
      });

      return res.json({
        data,
        meta: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    } catch (error) {
      console.error("[GET /admin/request-engagement] Error:", error);
      return res
        .status(500)
        .json({ error: "Failed to fetch request engagement" });
    }
  },
);

router.get(
  "/admin/users/:id/profile",
  authenticate,
  authorizeNgoAdmin(),
  async (req, res) => {
    try {
      const user = await User.findOne({ id: req.params.id })
        .select(userSafeFields)
        .lean();
      if (!user) return res.status(404).json({ error: "User not found" });
      if (
        !["citizen", "volunteer"].includes(user.role) &&
        !["superadmin", "admin", "ngo"].includes(req.user?.role || "")
      ) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const [campaignsJoinedList, requestsCreatedList, requestsCompletedList] =
        await Promise.all([
          Campaign.find({ "participants.userId": user.id }).lean(),
          AidRequest.find({ citizenId: user.id }).lean(),
          AidRequest.find({
            assignedVolunteerId: user.id,
            status: { $in: ["completed", "resolved"] },
          }).lean(),
        ]);

      return res.json({
        user: mapUser(user),
        stats: {
          totalCampaignsJoined: campaignsJoinedList.length,
          totalRequestsCreated: requestsCreatedList.length,
          totalRequestsCompleted: requestsCompletedList.length,
          leaderboardPoints: user.role === "volunteer" ? points(user) : 0,
          accountStatus: user.isVerified === false ? "Unverified" : "Active",
        },
        campaigns: campaignsJoinedList.map((c: any) => ({ id: c.id, title: c.title, status: c.status })),
        requests: requestsCreatedList.map((r: any) => ({ id: r.id, title: r.title, status: r.status, category: r.category })),
        tasks: requestsCompletedList.map((r: any) => ({ id: r.id, title: r.title, status: r.status, category: r.category })),
      });
    } catch (error) {
      console.error("[GET /admin/users/:id/profile] Error:", error);
      return res.status(500).json({ error: "Failed to fetch user profile" });
    }
  },
);

router.get(
  "/admin/tasks/stats",
  authenticate,
  authorizeNgoAdmin(),
  async (req, res) => {
    try {
      const query: any = {};

      // Overdue threshold: 3 days ago
      const threeDaysAgo = new Date();
      threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
      const overdueThreshold = threeDaysAgo.toISOString();

      const [total, pending, inProgress, assigned, completed, overdue] =
        await Promise.all([
          AidRequest.countDocuments(query),
          AidRequest.countDocuments({
            ...query,
            status: { $in: ["submitted", "pending"] },
          }),
          AidRequest.countDocuments({
            ...query,
            status: { $in: ["in_progress", "accepted", "assigned"] },
          }),
          AidRequest.countDocuments({
            ...query,
            assignedVolunteerId: { $exists: true, $nin: [null, ""] },
          }),
          AidRequest.countDocuments({
            ...query,
            status: { $in: ["completed", "resolved"] },
          }),
          AidRequest.countDocuments({
            ...query,
            status: { $nin: ["completed", "resolved", "cancelled"] },
            createdAt: { $lt: overdueThreshold },
          }),
        ]);

      return res.json({
        total,
        pending,
        inProgress,
        assigned,
        completed,
        overdue,
      });
    } catch (error) {
      console.error("[GET /admin/tasks/stats] Error:", error);
      return res.status(500).json({ error: "Failed to fetch task stats" });
    }
  },
);

router.get(
  "/admin/tasks/completion-metrics",
  authenticate,
  authorizeNgoAdmin(),
  async (req, res) => {
    try {
      const query: any = {};

      const [totalTasks, completedTasks] = await Promise.all([
        AidRequest.countDocuments(query),
        AidRequest.find({
          ...query,
          status: { $in: ["completed", "resolved"] },
        }).lean(),
      ]);

      const completedCount = completedTasks.length;
      const completionRate =
        totalTasks > 0 ? (completedCount / totalTasks) * 100 : 0;

      // Calculate average completion time in hours
      let totalDurationMs = 0;
      let validCompletionsCount = 0;

      for (const task of completedTasks) {
        if (task.createdAt && task.completedAt) {
          const start = new Date(task.createdAt).getTime();
          const end = new Date(task.completedAt).getTime();
          if (end > start) {
            totalDurationMs += end - start;
            validCompletionsCount++;
          }
        }
      }

      const averageCompletionTimeHours =
        validCompletionsCount > 0
          ? totalDurationMs / (1000 * 60 * 60) / validCompletionsCount
          : 0;

      // Category breakdown
      const categoryBreakdown: Record<
        string,
        { total: number; completed: number }
      > = {};
      const allTasks = await AidRequest.find(query)
        .select("category status")
        .lean();
      for (const t of allTasks) {
        const cat = t.category || "Other";
        if (!categoryBreakdown[cat]) {
          categoryBreakdown[cat] = { total: 0, completed: 0 };
        }
        categoryBreakdown[cat].total++;
        if (["completed", "resolved"].includes(t.status)) {
          categoryBreakdown[cat].completed++;
        }
      }

      return res.json({
        completionRate: Math.round(completionRate * 10) / 10,
        averageCompletionTimeHours:
          Math.round(averageCompletionTimeHours * 10) / 10,
        categoryBreakdown,
      });
    } catch (error) {
      console.error("[GET /admin/tasks/completion-metrics] Error:", error);
      return res
        .status(500)
        .json({ error: "Failed to fetch completion metrics" });
    }
  },
);

export default router;
