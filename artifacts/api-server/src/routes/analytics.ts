import { Router, type IRouter } from "express";
import mongoose from "mongoose";

import { authenticate } from "../middlewares/auth.js";
import { authorize } from "../middlewares/authorize.js";
import { success, error as apiError } from "../lib/response.js";

const router: IRouter = Router();

const COMPLETED_STATUSES = ["completed", "resolved", "FINISHED"];

router.get(
  "/volunteers/:id/impact/categories",
  authenticate,
  async (req, res) => {
    try {
      const { id } = req.params;
      if (!id) return res.status(400).json(apiError("Volunteer ID required"));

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

      return res.json(success(result));
    } catch (error) {
      console.error("[GET /volunteers/:id/impact/categories] Error:", error);
      return res
        .status(500)
        .json(apiError("Failed to fetch category stats"));
    }
  },
);

router.get(
  "/volunteers/:id/impact/monthly",
  authenticate,
  async (req, res) => {
    try {
      const { id } = req.params;
      if (!id) return res.status(400).json(apiError("Volunteer ID required"));

      const MONTH_NAMES = [
        "", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
      ];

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

      return res.json(success(result));
    } catch (error) {
      console.error("[GET /volunteers/:id/impact/monthly] Error:", error);
      return res
        .status(500)
        .json(apiError("Failed to fetch monthly stats"));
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

      return res.json(success(result));
    } catch (error) {
      console.error(
        "[GET /admin/analytics/registration-trend] Error:",
        error,
      );
      return res
        .status(500)
        .json(apiError("Failed to fetch registration trend"));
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

      return res.json(success(result));
    } catch (error) {
      console.error(
        "[GET /admin/analytics/priority-breakdown] Error:",
        error,
      );
      return res
        .status(500)
        .json(apiError("Failed to fetch priority breakdown"));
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

      return res.json(success(result));
    } catch (error) {
      console.error(
        "[GET /admin/analytics/resolution-timeline] Error:",
        error,
      );
      return res
        .status(500)
        .json(apiError("Failed to fetch resolution timeline"));
    }
  },
);

router.get(
  "/admin/analytics/district-coverage",
  authenticate,
  authorize("ngo", "admin", "superadmin"),
  async (_req, res) => {
    try {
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

      return res.json(success(result));
    } catch (error) {
      console.error(
        "[GET /admin/analytics/district-coverage] Error:",
        error,
      );
      return res
        .status(500)
        .json(apiError("Failed to fetch district coverage"));
    }
  },
);

export default router;
