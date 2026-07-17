import { Router, type IRouter } from "express";
import mongoose from "mongoose";
import { isMongoConnected, getFallbackStorage } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";
import { authorize } from "../middlewares/authorize.js";

const router: IRouter = Router();

const COMPLETED_STATUSES = ["completed", "resolved", "FINISHED"];

function aggregateFallbackByField(docs: any[], field: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const doc of docs) {
    const val = doc[field] || "unknown";
    counts[val] = (counts[val] || 0) + 1;
  }
  return counts;
}

router.get(
  "/volunteers/:id/impact/categories",
  authenticate,
  async (req, res) => {
    try {
      const { id } = req.params;
      if (!id) return res.status(400).json({ error: "Volunteer ID required" });

      const CATEGORY_COLORS: Record<string, string> = {
        elderly_care: "#1A6B4A",
        food: "#F07020",
        education: "#10B981",
        medical: "#DC2626",
        shelter: "#2563EB",
        clothing: "#7C3AED",
        emergency: "#EF4444",
        blood_donation: "#EC4899",
        welfare: "#06B6D4",
        other: "#6B7B72",
      };

      if (isMongoConnected()) {
        const MongoRequest = mongoose.model("Request");
        const categories = await MongoRequest.aggregate([
          {
            $match: {
              assignedVolunteerId: id,
              status: { $in: COMPLETED_STATUSES },
            },
          },
          { $group: { _id: "$category", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ]);

        const result = categories.map((c: any) => ({
          category: c._id || "other",
          count: c.count,
          color: CATEGORY_COLORS[c._id] || "#6B7B72",
        }));

        return res.json(result);
      }

      const storage = getFallbackStorage();
      const myTasks = Object.values(storage.data.requests || {}).filter(
        (r: any) => r.assignedVolunteerId === id && COMPLETED_STATUSES.includes(r.status),
      );
      const catCounts = aggregateFallbackByField(myTasks, "category");
      const result = Object.entries(catCounts)
        .map(([category, count]) => ({
          category,
          count,
          color: CATEGORY_COLORS[category] || "#6B7B72",
        }))
        .sort((a, b) => b.count - a.count);

      return res.json(result);
    } catch (error) {
      console.error("[GET /volunteers/:id/impact/categories] Error:", error);
      return res
        .status(500)
        .json({ error: "Failed to fetch category stats" });
    }
  },
);

router.get(
  "/volunteers/:id/impact/monthly",
  authenticate,
  async (req, res) => {
    try {
      const { id } = req.params;
      if (!id) return res.status(400).json({ error: "Volunteer ID required" });

      const MONTH_NAMES = [
        "", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
      ];

      if (isMongoConnected()) {
        const MongoRequest = mongoose.model("Request");
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

        const monthly = await MongoRequest.aggregate([
          {
            $match: {
              assignedVolunteerId: id,
              status: { $in: COMPLETED_STATUSES },
              updatedAt: { $gte: sixMonthsAgo },
            },
          },
          {
            $group: {
              _id: {
                year: { $year: "$updatedAt" },
                month: { $month: "$updatedAt" },
              },
              tasks: { $sum: 1 },
            },
          },
          { $sort: { "_id.year": 1, "_id.month": 1 } },
        ]);

        const result = monthly.map((m: any) => ({
          month: MONTH_NAMES[m._id.month] || "Unknown",
          tasks: m.tasks,
        }));

        if (result.length === 0) {
          const now = new Date();
          for (let i = 5; i >= 0; i--) {
            const d = new Date(now);
            d.setMonth(d.getMonth() - i);
            result.push({ month: MONTH_NAMES[d.getMonth() + 1], tasks: 0 });
          }
        }

        return res.json(result);
      }

      const storage = getFallbackStorage();
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

      const myTasks = Object.values(storage.data.requests || {}).filter(
        (r: any) =>
          r.assignedVolunteerId === id &&
          COMPLETED_STATUSES.includes(r.status) &&
          new Date(r.updatedAt || 0) >= sixMonthsAgo,
      );

      const monthMap: Record<string, number> = {};
      for (const task of myTasks) {
        const d = new Date((task as any).updatedAt || 0);
        const key = `${d.getFullYear()}-${d.getMonth() + 1}`;
        monthMap[key] = (monthMap[key] || 0) + 1;
      }

      const result: Array<{ month: string; tasks: number }> = [];
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now);
        d.setMonth(d.getMonth() - i);
        const key = `${d.getFullYear()}-${d.getMonth() + 1}`;
        result.push({ month: MONTH_NAMES[d.getMonth() + 1], tasks: monthMap[key] || 0 });
      }

      return res.json(result);
    } catch (error) {
      console.error("[GET /volunteers/:id/impact/monthly] Error:", error);
      return res
        .status(500)
        .json({ error: "Failed to fetch monthly stats" });
    }
  },
);

router.get(
  "/admin/analytics/registration-trend",
  authenticate,
  authorize("ngo", "admin", "superadmin"),
  async (_req, res) => {
    try {
      const MONTH_NAMES = [
        "", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
      ];

      if (isMongoConnected()) {
        const MongoUser = mongoose.model("User");
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

        const trend = await MongoUser.aggregate([
          {
            $match: {
              createdAt: { $gte: sixMonthsAgo },
              role: { $in: ["citizen", "volunteer"] },
            },
          },
          {
            $group: {
              _id: {
                year: { $year: "$createdAt" },
                month: { $month: "$createdAt" },
                role: "$role",
              },
              count: { $sum: 1 },
            },
          },
          { $sort: { "_id.year": 1, "_id.month": 1 } },
        ]);

        const monthMap: Record<string, { citizens: number; volunteers: number }> = {};
        for (const item of trend) {
          const key = `${item._id.year}-${item._id.month}`;
          if (!monthMap[key]) {
            monthMap[key] = { citizens: 0, volunteers: 0 };
          }
          if (item._id.role === "citizen") {
            monthMap[key].citizens = item.count;
          } else {
            monthMap[key].volunteers = item.count;
          }
        }

        const result = Object.entries(monthMap).map(([key, data]) => {
          const [, month] = key.split("-").map(Number);
          return {
            month: MONTH_NAMES[month] || "Unknown",
            citizens: data.citizens,
            volunteers: data.volunteers,
          };
        });

        return res.json(result);
      }

      const storage = getFallbackStorage();
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

      const recentUsers = Object.values(storage.data.users || {}).filter(
        (u: any) =>
          ["citizen", "volunteer"].includes(u.role) &&
          new Date(u.createdAt || 0) >= sixMonthsAgo,
      );

      const monthMap: Record<string, { citizens: number; volunteers: number }> = {};
      for (const u of recentUsers) {
        const d = new Date((u as any).createdAt || 0);
        const key = `${d.getFullYear()}-${d.getMonth() + 1}`;
        if (!monthMap[key]) monthMap[key] = { citizens: 0, volunteers: 0 };
        if ((u as any).role === "citizen") monthMap[key].citizens++;
        else monthMap[key].volunteers++;
      }

      const result = Object.entries(monthMap).map(([key, data]) => {
        const [, month] = key.split("-").map(Number);
        return { month: MONTH_NAMES[month] || "Unknown", ...data };
      });

      return res.json(result);
    } catch (error) {
      console.error(
        "[GET /admin/analytics/registration-trend] Error:",
        error,
      );
      return res
        .status(500)
        .json({ error: "Failed to fetch registration trend" });
    }
  },
);

router.get(
  "/admin/analytics/priority-breakdown",
  authenticate,
  authorize("ngo", "admin", "superadmin"),
  async (_req, res) => {
    try {
      const LABELS: Record<number, string> = {
        1: "Low priority",
        2: "Medium priority",
        3: "Medium priority",
        4: "High priority",
        5: "Critical priority",
      };

      if (isMongoConnected()) {
        const MongoRequest = mongoose.model("Request");
        const breakdown = await MongoRequest.aggregate([
          {
            $group: {
              _id: "$urgency",
              count: { $sum: 1 },
              completed: {
                $sum: {
                  $cond: [
                    { $in: ["$status", COMPLETED_STATUSES] },
                    1,
                    0,
                  ],
                },
              },
            },
          },
          { $sort: { _id: 1 } },
        ]);

        const result = breakdown.map((b: any) => ({
          name: LABELS[b._id] || `Priority ${b._id}`,
          count: b.count,
          completed: b.completed,
        }));

        return res.json(result);
      }

      const storage = getFallbackStorage();
      const allRequests = Object.values(storage.data.requests || {});
      const priorityMap: Record<number, { count: number; completed: number }> = {};

      for (const r of allRequests) {
        const urgency = (r as any).urgency || 3;
        if (!priorityMap[urgency]) priorityMap[urgency] = { count: 0, completed: 0 };
        priorityMap[urgency].count++;
        if (COMPLETED_STATUSES.includes((r as any).status)) {
          priorityMap[urgency].completed++;
        }
      }

      const result = Object.entries(priorityMap)
        .map(([id, data]) => ({
          name: LABELS[Number(id)] || `Priority ${id}`,
          count: data.count,
          completed: data.completed,
        }))
        .sort((a, b) => a.count - b.count);

      return res.json(result);
    } catch (error) {
      console.error(
        "[GET /admin/analytics/priority-breakdown] Error:",
        error,
      );
      return res
        .status(500)
        .json({ error: "Failed to fetch priority breakdown" });
    }
  },
);

router.get(
  "/admin/analytics/resolution-timeline",
  authenticate,
  authorize("ngo", "admin", "superadmin"),
  async (_req, res) => {
    try {
      const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

      if (isMongoConnected()) {
        const MongoRequest = mongoose.model("Request");
        const timeline = await MongoRequest.aggregate([
          {
            $group: {
              _id: {
                dayOfWeek: { $dayOfWeek: "$createdAt" },
                type: "submitted",
              },
              count: { $sum: 1 },
            },
          },
        ]);

        const resolved = await MongoRequest.aggregate([
          {
            $match: {
              status: { $in: COMPLETED_STATUSES },
            },
          },
          {
            $group: {
              _id: {
                dayOfWeek: { $dayOfWeek: "$updatedAt" },
                type: "resolved",
              },
              count: { $sum: 1 },
            },
          },
        ]);

        const dayMap: Record<number, { submitted: number; resolved: number }> = {};
        for (let i = 1; i <= 7; i++) {
          dayMap[i] = { submitted: 0, resolved: 0 };
        }

        for (const item of timeline) {
          dayMap[item._id.dayOfWeek].submitted = item.count;
        }
        for (const item of resolved) {
          dayMap[item._id.dayOfWeek].resolved = item.count;
        }

        const result = [1, 2, 3, 4, 5, 6, 7].map((dayIdx) => ({
          day: DAY_NAMES[dayIdx - 1],
          submitted: dayMap[dayIdx].submitted,
          resolved: dayMap[dayIdx].resolved,
        }));

        return res.json(result);
      }

      const storage = getFallbackStorage();
      const allRequests = Object.values(storage.data.requests || {});
      const dayMap: Record<number, { submitted: number; resolved: number }> = {};
      for (let i = 1; i <= 7; i++) {
        dayMap[i] = { submitted: 0, resolved: 0 };
      }

      for (const r of allRequests) {
        const created = new Date((r as any).createdAt || 0);
        const dayOfWeek = created.getDay() + 1;
        dayMap[dayOfWeek].submitted++;

        if (COMPLETED_STATUSES.includes((r as any).status)) {
          const updated = new Date((r as any).updatedAt || 0);
          const resolvedDay = updated.getDay() + 1;
          dayMap[resolvedDay].resolved++;
        }
      }

      const result = [1, 2, 3, 4, 5, 6, 7].map((dayIdx) => ({
        day: DAY_NAMES[dayIdx - 1],
        submitted: dayMap[dayIdx].submitted,
        resolved: dayMap[dayIdx].resolved,
      }));

      return res.json(result);
    } catch (error) {
      console.error(
        "[GET /admin/analytics/resolution-timeline] Error:",
        error,
      );
      return res
        .status(500)
        .json({ error: "Failed to fetch resolution timeline" });
    }
  },
);

router.get(
  "/admin/analytics/district-coverage",
  authenticate,
  authorize("ngo", "admin", "superadmin"),
  async (_req, res) => {
    try {
      if (isMongoConnected()) {
        const MongoCampaign = mongoose.model("Campaign");
        const MongoUser = mongoose.model("User");

        const [campaignCounts, volunteerCounts] = await Promise.all([
          MongoCampaign.aggregate([
            { $unwind: "$district" },
            { $group: { _id: "$district", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
          ]),
          MongoUser.aggregate([
            { $match: { role: "volunteer" } },
            { $group: { _id: "$location.district", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
          ]),
        ]);

        const districtMap: Record<string, { campaigns: number; volunteers: number }> = {};

        for (const c of campaignCounts) {
          const d = c._id || "Unknown";
          if (!districtMap[d]) districtMap[d] = { campaigns: 0, volunteers: 0 };
          districtMap[d].campaigns = c.count;
        }
        for (const v of volunteerCounts) {
          const d = v._id || "Unknown";
          if (!districtMap[d]) districtMap[d] = { campaigns: 0, volunteers: 0 };
          districtMap[d].volunteers = v.count;
        }

        const result = Object.entries(districtMap)
          .map(([district, data]) => ({ district, ...data }))
          .sort((a, b) => b.volunteers - a.volunteers);

        return res.json(result);
      }

      const storage = getFallbackStorage();
      const allCampaigns = Object.values(storage.data.campaigns || {});
      const allUsers = Object.values(storage.data.users || {});

      const districtMap: Record<string, { campaigns: number; volunteers: number }> = {};

      for (const c of allCampaigns) {
        const d = (c as any).district || (c as any).location?.district || "Unknown";
        if (!districtMap[d]) districtMap[d] = { campaigns: 0, volunteers: 0 };
        districtMap[d].campaigns++;
      }
      for (const u of allUsers) {
        if ((u as any).role === "volunteer") {
          const d = (u as any).location?.district || "Unknown";
          if (!districtMap[d]) districtMap[d] = { campaigns: 0, volunteers: 0 };
          districtMap[d].volunteers++;
        }
      }

      const result = Object.entries(districtMap)
        .map(([district, data]) => ({ district, ...data }))
        .sort((a, b) => b.volunteers - a.volunteers);

      return res.json(result);
    } catch (error) {
      console.error(
        "[GET /admin/analytics/district-coverage] Error:",
        error,
      );
      return res
        .status(500)
        .json({ error: "Failed to fetch district coverage" });
    }
  },
);

export default router;
