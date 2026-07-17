import { Router, type IRouter } from "express";
import mongoose from "mongoose";
import { User, isMongoConnected, getFallbackStorage } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";

const router: IRouter = Router();

interface ImpactReport {
  period: { start: string; end: string };
  summary: {
    totalRequests: number;
    resolvedRequests: number;
    resolutionRate: number;
    averageResolutionTime: string;
    totalVolunteers: number;
    activeVolunteers: number;
    totalCampaigns: number;
    completedCampaigns: number;
  };
  topCategories: Array<{ category: string; count: number; percentage: number }>;
  districtBreakdown: Array<{ district: string; requests: number; resolved: number }>;
  volunteerPerformance: Array<{ name: string; tasksCompleted: number; rating: number }>;
}

function getFallbackImpactReport(startDate: string, endDate: string): ImpactReport {
  const storage = getFallbackStorage();
  const allUsers = Object.values(storage.data.users || {});
  const allRequests = Object.values(storage.data.requests || {});
  const allCampaigns = Object.values(storage.data.campaigns || {});

  const start = new Date(startDate);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);

  const filteredRequests = allRequests.filter((r: any) => {
    const created = new Date(r.createdAt || 0);
    return created >= start && created <= end;
  });

  const filteredCampaigns = allCampaigns.filter((c: any) => {
    const created = new Date(c.createdAt || 0);
    return created >= start && created <= end;
  });

  const resolvedStatuses = ["completed", "resolved", "FINISHED"];
  const resolvedRequests = filteredRequests.filter((r: any) =>
    resolvedStatuses.includes(r.status),
  );

  const allVolunteers = allUsers.filter(
    (u: any) => u.role === "volunteer",
  );
  const activeVolunteers = allUsers.filter(
    (u: any) => u.role === "volunteer" && u.accountStatus === "active",
  );

  let totalResolutionTimeMs = 0;
  let resolvedCount = 0;
  for (const req of resolvedRequests) {
    const r = req as any;
    const created = new Date(r.createdAt || 0).getTime();
    let resolvedAt = created;
    if (r.timeline && Array.isArray(r.timeline)) {
      const resolvedEntry = r.timeline.find(
        (t: any) =>
          resolvedStatuses.includes(t.status) && t.timestamp,
      );
      if (resolvedEntry) {
        resolvedAt = new Date(resolvedEntry.timestamp).getTime();
      }
    }
    if (resolvedAt > created) {
      totalResolutionTimeMs += resolvedAt - created;
      resolvedCount++;
    }
  }

  const avgResolutionMs = resolvedCount > 0 ? totalResolutionTimeMs / resolvedCount : 0;
  const avgHours = Math.floor(avgResolutionMs / (1000 * 60 * 60));
  const avgMinutes = Math.floor((avgResolutionMs % (1000 * 60 * 60)) / (1000 * 60));
  const averageResolutionTime =
    avgResolutionMs > 0
      ? `${avgHours}h ${avgMinutes}m`
      : "N/A";

  const categoryCounts: Record<string, number> = {};
  for (const req of filteredRequests) {
    const cat = (req as any).category || "other";
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
  }
  const totalFilteredRequests = filteredRequests.length;
  const topCategories = Object.entries(categoryCounts)
    .map(([category, count]) => ({
      category,
      count,
      percentage:
        totalFilteredRequests > 0
          ? Math.round((count / totalFilteredRequests) * 10000) / 100
          : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const districtMap: Record<string, { requests: number; resolved: number }> = {};
  for (const req of filteredRequests) {
    const r = req as any;
    const district = r.district || r.location?.district || "unknown";
    if (!districtMap[district]) {
      districtMap[district] = { requests: 0, resolved: 0 };
    }
    districtMap[district].requests++;
    if (resolvedStatuses.includes(r.status)) {
      districtMap[district].resolved++;
    }
  }
  const districtBreakdown = Object.entries(districtMap)
    .map(([district, data]) => ({ district, ...data }))
    .sort((a, b) => b.requests - a.requests);

  const completedByVolunteer: Record<string, { name: string; count: number }> = {};
  for (const req of resolvedRequests) {
    const r = req as any;
    if (r.assignedVolunteerId) {
      const vid = r.assignedVolunteerId;
      if (!completedByVolunteer[vid]) {
        const volunteer = allUsers.find((u: any) => u.id === vid) as any;
        completedByVolunteer[vid] = {
          name: volunteer?.name || "Unknown",
          count: 0,
        };
      }
      completedByVolunteer[vid].count++;
    }
  }
  const volunteerPerformance = Object.values(completedByVolunteer)
    .map((entry) => {
      const volunteer = allUsers.find(
        (u: any) => u.name === entry.name,
      ) as any;
      return {
        name: entry.name,
        tasksCompleted: entry.count,
        rating: volunteer?.rating || 0,
      };
    })
    .sort((a, b) => b.tasksCompleted - a.tasksCompleted);

  const resolutionRate =
    totalFilteredRequests > 0
      ? Math.round((resolvedRequests.length / totalFilteredRequests) * 10000) / 100
      : 0;

  const completedCampaignsCount = filteredCampaigns.filter(
    (c: any) => resolvedStatuses.includes(c.status),
  ).length;

  return {
    period: { start: startDate, end: endDate },
    summary: {
      totalRequests: totalFilteredRequests,
      resolvedRequests: resolvedRequests.length,
      resolutionRate,
      averageResolutionTime,
      totalVolunteers: allVolunteers.length,
      activeVolunteers: activeVolunteers.length,
      totalCampaigns: filteredCampaigns.length,
      completedCampaigns: completedCampaignsCount,
    },
    topCategories,
    districtBreakdown,
    volunteerPerformance,
  };
}

const getImpactReport = async (req: any, res: any) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res
        .status(400)
        .json({ error: "startDate and endDate query parameters are required" });
    }

    if (!isMongoConnected()) {
      const report = getFallbackImpactReport(startDate, endDate);
      return res.json(report);
    }

    const MongoRequest = mongoose.model("Request");
    const MongoCampaign = mongoose.model("Campaign");

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);
    end.setHours(23, 59, 59, 999);

    const [requests, campaigns, volunteers, activeVolunteersList] =
      await Promise.all([
        MongoRequest.find({
          createdAt: { $gte: start.toISOString(), $lte: end.toISOString() },
        }).lean(),
        MongoCampaign.find({
          createdAt: { $gte: start.toISOString(), $lte: end.toISOString() },
        }).lean(),
        User.find({ role: "volunteer" }).lean(),
        User.find({ role: "volunteer", accountStatus: "active" }).lean(),
      ]);

    const resolvedStatuses = ["completed", "resolved", "FINISHED"];
    const resolvedRequests = (requests as any[]).filter((r) =>
      resolvedStatuses.includes(r.status),
    );

    let totalResolutionTimeMs = 0;
    let resolvedCount = 0;
    for (const req of resolvedRequests) {
      const created = new Date(req.createdAt || 0).getTime();
      let resolvedAt = created;
      if (req.timeline && Array.isArray(req.timeline)) {
        const resolvedEntry = req.timeline.find(
          (t: any) =>
            resolvedStatuses.includes(t.status) && t.timestamp,
        );
        if (resolvedEntry) {
          resolvedAt = new Date(resolvedEntry.timestamp).getTime();
        }
      }
      if (resolvedAt > created) {
        totalResolutionTimeMs += resolvedAt - created;
        resolvedCount++;
      }
    }

    const avgResolutionMs =
      resolvedCount > 0 ? totalResolutionTimeMs / resolvedCount : 0;
    const avgHours = Math.floor(avgResolutionMs / (1000 * 60 * 60));
    const avgMinutes = Math.floor(
      (avgResolutionMs % (1000 * 60 * 60)) / (1000 * 60),
    );
    const averageResolutionTime =
      avgResolutionMs > 0 ? `${avgHours}h ${avgMinutes}m` : "N/A";

    const categoryCounts: Record<string, number> = {};
    for (const req of requests as any[]) {
      const cat = req.category || "other";
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    }
    const totalFilteredRequests = (requests as any[]).length;
    const topCategories = Object.entries(categoryCounts)
      .map(([category, count]) => ({
        category,
        count,
        percentage:
          totalFilteredRequests > 0
            ? Math.round((count / totalFilteredRequests) * 10000) / 100
            : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const districtMap: Record<string, { requests: number; resolved: number }> =
      {};
    for (const req of requests as any[]) {
      const district =
        req.district || req.location?.district || "unknown";
      if (!districtMap[district]) {
        districtMap[district] = { requests: 0, resolved: 0 };
      }
      districtMap[district].requests++;
      if (resolvedStatuses.includes(req.status)) {
        districtMap[district].resolved++;
      }
    }
    const districtBreakdown = Object.entries(districtMap)
      .map(([district, data]) => ({ district, ...data }))
      .sort((a, b) => b.requests - a.requests);

    const completedByVolunteer: Record<
      string,
      { name: string; count: number }
    > = {};
    for (const req of resolvedRequests) {
      if (req.assignedVolunteerId) {
        const vid = req.assignedVolunteerId;
        if (!completedByVolunteer[vid]) {
          const volunteer = (volunteers as any[]).find(
            (u) => u.id === vid,
          );
          completedByVolunteer[vid] = {
            name: volunteer?.name || "Unknown",
            count: 0,
          };
        }
        completedByVolunteer[vid].count++;
      }
    }
    const volunteerPerformance = Object.values(completedByVolunteer)
      .map((entry) => {
        const volunteer = (volunteers as any[]).find(
          (u) => u.name === entry.name,
        );
        return {
          name: entry.name,
          tasksCompleted: entry.count,
          rating: volunteer?.rating || 0,
        };
      })
      .sort((a, b) => b.tasksCompleted - a.tasksCompleted);

    const resolutionRate =
      totalFilteredRequests > 0
        ? Math.round(
            (resolvedRequests.length / totalFilteredRequests) * 10000,
          ) / 100
        : 0;

    const completedCampaignsCount = (campaigns as any[]).filter((c) =>
      resolvedStatuses.includes(c.status),
    ).length;

    const report: ImpactReport = {
      period: { start: startDate as string, end: endDate as string },
      summary: {
        totalRequests: totalFilteredRequests,
        resolvedRequests: resolvedRequests.length,
        resolutionRate,
        averageResolutionTime,
        totalVolunteers: (volunteers as any[]).length,
        activeVolunteers: (activeVolunteersList as any[]).length,
        totalCampaigns: (campaigns as any[]).length,
        completedCampaigns: completedCampaignsCount,
      },
      topCategories,
      districtBreakdown,
      volunteerPerformance,
    };

    return res.json(report);
  } catch (error) {
    console.error("[GET /reports/impact] Error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

router.get("/reports/impact", authenticate, getImpactReport);

export default router;
