import { Router, type IRouter } from "express";
import mongoose from "mongoose";
import { isMongoConnected, getFallbackStorage } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";

const router: IRouter = Router();

const ACTIVE_REQUEST_STATUSES = ["submitted", "in_progress", "accepted", "assigned"];
const RESOLVED_REQUEST_STATUSES = ["completed", "resolved", "FINISHED"];
const ACTIVE_CAMPAIGN_STATUSES = ["published", "ongoing", "active"];
const COMPLETED_CAMPAIGN_STATUSES = ["FINISHED", "completed"];

function aggregateByField(docs: any[], field: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const doc of docs) {
    const val = doc[field] || "unknown";
    counts[val] = (counts[val] || 0) + 1;
  }
  return counts;
}

function getFallbackDashboardData(currentUser: any) {
  const storage = getFallbackStorage();
  const allUsers = Object.values(storage.data.users || {});
  const allRequests = Object.values(storage.data.requests || {});
  const allCampaigns = Object.values(storage.data.campaigns || {});

  if (currentUser.role === "superadmin" || currentUser.role === "admin" || currentUser.role === "ngo") {
    const userCounts: Record<string, number> = { citizen: 0, volunteer: 0, ngo: 0, superadmin: 0, admin: 0 };
    const userStatusCounts: Record<string, number> = { active: 0, inactive: 0, suspended: 0 };
    for (const u of allUsers) {
      const role = (u as any).role || "citizen";
      if (role in userCounts) userCounts[role]++;
      const status = (u as any).accountStatus || "active";
      if (status in userStatusCounts) userStatusCounts[status]++;
    }

    const totalCitizens = userCounts.citizen;
    const totalVolunteers = userCounts.volunteer;
    const totalNgoAdmins = userCounts.ngo;
    const totalSuperAdmins = userCounts.superadmin;
    const totalAdmins = userCounts.admin;
    const totalUsers = totalCitizens + totalVolunteers + totalNgoAdmins + totalSuperAdmins + totalAdmins;

    const requestStatusCounts = aggregateByField(allRequests, "status");
    let totalRequests = 0;
    let pendingRequests = 0;
    let resolvedRequests = 0;
    for (const [status, count] of Object.entries(requestStatusCounts)) {
      totalRequests += count;
      if (ACTIVE_REQUEST_STATUSES.includes(status)) pendingRequests += count;
      if (RESOLVED_REQUEST_STATUSES.includes(status)) resolvedRequests += count;
    }

    const campaignStatusCounts = aggregateByField(allCampaigns, "status");
    let totalCampaigns = 0;
    let activeCampaigns = 0;
    let completedCampaigns = 0;
    let upcomingCampaigns = 0;
    let cancelledCampaigns = 0;
    for (const [status, count] of Object.entries(campaignStatusCounts)) {
      totalCampaigns += count;
      if (ACTIVE_CAMPAIGN_STATUSES.includes(status)) activeCampaigns += count;
      if (COMPLETED_CAMPAIGN_STATUSES.includes(status)) completedCampaigns += count;
      if (status === "draft") upcomingCampaigns += count;
      if (status === "cancelled") cancelledCampaigns += count;
    }

    const recentRequests = [...allRequests]
      .sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, 5);
    const ngoCampaignsList = [...allCampaigns]
      .sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, 5);

    return {
      totalCitizens,
      totalVolunteers,
      totalNgoAdmins,
      totalSuperAdmins,
      totalAdmins,
      totalUsers,
      totalRequests,
      totalCampaigns,
      pendingRequests,
      resolvedRequests,
      activeCampaigns,
      completedCampaigns,
      upcomingCampaigns,
      cancelledCampaigns,
      requestStatusCounts,
      campaignStatusCounts,
      userStatusCounts,
      recentRequests,
      ngoId: currentUser.id,
      ngoName: currentUser.name,
      totalNgoRequests: totalRequests,
      totalNgoCampaigns: totalCampaigns,
      totalVolunteersAvailable: totalVolunteers,
      pendingNgoRequests: pendingRequests,
      resolvedNgoRequests: resolvedRequests,
      recentNgoRequests: recentRequests,
      ngoCampaigns: ngoCampaignsList,
    };
  }

  if (currentUser.role === "citizen") {
    const myRequests = allRequests.filter((r: any) => r.citizenId === currentUser.id);
    const myRequestStatusCounts = aggregateByField(myRequests, "status");
    let myPending = 0;
    let myResolved = 0;
    for (const [status, count] of Object.entries(myRequestStatusCounts)) {
      if (ACTIVE_REQUEST_STATUSES.includes(status)) myPending += count;
      if (RESOLVED_REQUEST_STATUSES.includes(status)) myResolved += count;
    }

    const myRecentRequests = [...myRequests]
      .sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, 5);

    const myCampaigns = allCampaigns.filter((c: any) =>
      c.participants?.some((p: any) => p.userId === currentUser.id),
    );
    let myActiveCampaigns = 0;
    let myCompletedCampaigns = 0;
    for (const c of myCampaigns) {
      if (ACTIVE_CAMPAIGN_STATUSES.includes((c as any).status)) myActiveCampaigns++;
      if (COMPLETED_CAMPAIGN_STATUSES.includes((c as any).status)) myCompletedCampaigns++;
    }

    return {
      myRequests: myRequests.length,
      myPending,
      myResolved,
      myRequestStatusCounts,
      myRecentRequests,
      myCampaignCount: myCampaigns.length,
      myActiveCampaigns,
      myCompletedCampaigns,
      myRecentCampaigns: myCampaigns.slice(0, 5),
    };
  }

  if (currentUser.role === "volunteer") {
    const myTasks = allRequests.filter((r: any) => r.assignedVolunteerId === currentUser.id);
    const myTaskStatusCounts = aggregateByField(myTasks, "status");
    let myAssignedTasks = 0;
    let myCompletedTasks = 0;
    for (const [status, count] of Object.entries(myTaskStatusCounts)) {
      if (ACTIVE_REQUEST_STATUSES.includes(status)) myAssignedTasks += count;
      if (status === "completed" || status === "FINISHED" || status === "resolved") myCompletedTasks += count;
    }

    const myRecentTasks = [...myTasks]
      .sort((a: any, b: any) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime())
      .slice(0, 5);

    const myCampaigns = allCampaigns.filter((c: any) =>
      c.participants?.some((p: any) => p.userId === currentUser.id),
    );
    let myActiveCampaigns = 0;
    let myCompletedCampaigns = 0;
    for (const c of myCampaigns) {
      if (ACTIVE_CAMPAIGN_STATUSES.includes((c as any).status)) myActiveCampaigns++;
      if (COMPLETED_CAMPAIGN_STATUSES.includes((c as any).status)) myCompletedCampaigns++;
    }

    return {
      myRequests: myAssignedTasks + myCompletedTasks,
      myActiveTasks: myAssignedTasks,
      myCompletedTasks,
      myTaskStatusCounts,
      myRecentTasks,
      myCampaignCount: myCampaigns.length,
      myActiveCampaigns,
      myCompletedCampaigns,
      myRecentCampaigns: myCampaigns.slice(0, 5),
    };
  }

  return { message: "Dashboard not available for this role" };
}

const getDashboardStats = async (req: any, res: any) => {
  try {
    const currentUser = req.user!;

    if (!isMongoConnected()) {
      return res.json(getFallbackDashboardData(currentUser));
    }

    const MongoUser = mongoose.model("User");
    const MongoRequest = mongoose.model("Request");
    const MongoCampaign = mongoose.model("Campaign");

    if (currentUser.role === "superadmin" || currentUser.role === "admin" || currentUser.role === "ngo") {
      const [
        userStats,
        userStatusStats,
        requestStats,
        campaignStats,
        recentRequests,
        ngoCampaignsList,
      ] = await Promise.all([
        MongoUser.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
        MongoUser.aggregate([{ $group: { _id: "$accountStatus", count: { $sum: 1 } } }]),
        MongoRequest.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        MongoCampaign.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        MongoRequest.find()
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
        MongoCampaign.find()
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
      ]);

      const userCounts = { citizen: 0, volunteer: 0, ngo: 0, superadmin: 0, admin: 0 };
      userStats.forEach((item: any) => {
        if (item._id && item._id in userCounts) {
          userCounts[item._id as keyof typeof userCounts] = item.count;
        }
      });

      const userStatusCounts = { active: 0, inactive: 0, suspended: 0 };
      userStatusStats.forEach((item: any) => {
        if (item._id && item._id in userStatusCounts) {
          userStatusCounts[item._id as keyof typeof userStatusCounts] = item.count;
        }
      });

      const totalCitizens = userCounts.citizen;
      const totalVolunteers = userCounts.volunteer;
      const totalNgoAdmins = userCounts.ngo;
      const totalSuperAdmins = userCounts.superadmin;
      const totalAdmins = userCounts.admin;
      const totalUsers = totalCitizens + totalVolunteers + totalNgoAdmins + totalSuperAdmins + totalAdmins;

      let totalRequests = 0;
      let pendingRequests = 0;
      let resolvedRequests = 0;
      const requestStatusCounts: Record<string, number> = {};
      requestStats.forEach((item: any) => {
        totalRequests += item.count;
        requestStatusCounts[item._id] = item.count;
        if (ACTIVE_REQUEST_STATUSES.includes(item._id)) {
          pendingRequests += item.count;
        }
        if (RESOLVED_REQUEST_STATUSES.includes(item._id)) {
          resolvedRequests += item.count;
        }
      });

      let totalCampaigns = 0;
      let activeCampaigns = 0;
      let completedCampaigns = 0;
      let upcomingCampaigns = 0;
      let cancelledCampaigns = 0;
      const campaignStatusCounts: Record<string, number> = {};
      campaignStats.forEach((item: any) => {
        totalCampaigns += item.count;
        campaignStatusCounts[item._id] = item.count;
        if (ACTIVE_CAMPAIGN_STATUSES.includes(item._id)) {
          activeCampaigns += item.count;
        }
        if (COMPLETED_CAMPAIGN_STATUSES.includes(item._id)) {
          completedCampaigns += item.count;
        }
        if (item._id === "draft") {
          upcomingCampaigns += item.count;
        }
        if (item._id === "cancelled") {
          cancelledCampaigns += item.count;
        }
      });

      return res.json({
        totalCitizens,
        totalVolunteers,
        totalNgoAdmins,
        totalSuperAdmins,
        totalAdmins,
        totalUsers,
        totalRequests,
        totalCampaigns,
        pendingRequests,
        resolvedRequests,
        activeCampaigns,
        completedCampaigns,
        upcomingCampaigns,
        cancelledCampaigns,
        requestStatusCounts,
        campaignStatusCounts,
        userStatusCounts,
        recentRequests,
        ngoId: currentUser.id,
        ngoName: currentUser.name,
        totalNgoRequests: totalRequests,
        totalNgoCampaigns: totalCampaigns,
        totalVolunteersAvailable: totalVolunteers,
        pendingNgoRequests: pendingRequests,
        resolvedNgoRequests: resolvedRequests,
        recentNgoRequests: recentRequests,
        ngoCampaigns: ngoCampaignsList,
      });
    }

    if (currentUser.role === "citizen") {
      const [myRequestStats, myRecentRequests, myCampaigns] = await Promise.all([
        MongoRequest.aggregate([
          { $match: { citizenId: currentUser.id } },
          { $group: { _id: "$status", count: { $sum: 1 } } }
        ]),
        MongoRequest.find({ citizenId: currentUser.id })
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
        MongoCampaign.find({ "participants.userId": currentUser.id })
          .sort({ eventDate: -1 })
          .limit(5)
          .lean(),
      ]);

      let myRequests = 0;
      let myPending = 0;
      let myResolved = 0;
      const myRequestStatusCounts: Record<string, number> = {};
      myRequestStats.forEach((item: any) => {
        myRequests += item.count;
        myRequestStatusCounts[item._id] = item.count;
        if (ACTIVE_REQUEST_STATUSES.includes(item._id)) {
          myPending += item.count;
        }
        if (RESOLVED_REQUEST_STATUSES.includes(item._id)) {
          myResolved += item.count;
        }
      });

      let myCampaignCount = myCampaigns.length;
      let myActiveCampaigns = 0;
      let myCompletedCampaigns = 0;
      (myCampaigns as any[]).forEach((c: any) => {
        if (ACTIVE_CAMPAIGN_STATUSES.includes(c.status)) myActiveCampaigns++;
        if (COMPLETED_CAMPAIGN_STATUSES.includes(c.status)) myCompletedCampaigns++;
      });

      return res.json({
        myRequests,
        myPending,
        myResolved,
        myRequestStatusCounts,
        myRecentRequests,
        myCampaignCount,
        myActiveCampaigns,
        myCompletedCampaigns,
        myRecentCampaigns: myCampaigns,
      });
    }

    if (currentUser.role === "volunteer") {
      const [myTaskStats, myRecentTasks, myCampaigns] = await Promise.all([
        MongoRequest.aggregate([
          { $match: { assignedVolunteerId: currentUser.id } },
          { $group: { _id: "$status", count: { $sum: 1 } } }
        ]),
        MongoRequest.find({ assignedVolunteerId: currentUser.id })
          .sort({ updatedAt: -1 })
          .limit(5)
          .lean(),
        MongoCampaign.find({ "participants.userId": currentUser.id })
          .sort({ eventDate: -1 })
          .limit(5)
          .lean(),
      ]);

      let myAssignedTasks = 0;
      let myCompletedTasks = 0;
      const myTaskStatusCounts: Record<string, number> = {};
      myTaskStats.forEach((item: any) => {
        myTaskStatusCounts[item._id] = item.count;
        if (ACTIVE_REQUEST_STATUSES.includes(item._id)) {
          myAssignedTasks += item.count;
        }
        if (item._id === "completed" || item._id === "FINISHED" || item._id === "resolved") {
          myCompletedTasks += item.count;
        }
      });

      let myCampaignCount = myCampaigns.length;
      let myActiveCampaigns = 0;
      let myCompletedCampaigns = 0;
      (myCampaigns as any[]).forEach((c: any) => {
        if (ACTIVE_CAMPAIGN_STATUSES.includes(c.status)) myActiveCampaigns++;
        if (COMPLETED_CAMPAIGN_STATUSES.includes(c.status)) myCompletedCampaigns++;
      });

      return res.json({
        myRequests: myAssignedTasks + myCompletedTasks,
        myActiveTasks: myAssignedTasks,
        myCompletedTasks,
        myTaskStatusCounts,
        myRecentTasks,
        myCampaignCount,
        myActiveCampaigns,
        myCompletedCampaigns,
        myRecentCampaigns: myCampaigns,
      });
    }

    return res.json({ message: "Dashboard not available for this role" });
  } catch (error) {
    console.error("[GET /dashboard/stats] Error:", error);
    return res.status(500).json({ error: "Failed to fetch dashboard data" });
  }
};

// Expose both /dashboard and /dashboard/stats
router.get("/dashboard", authenticate, getDashboardStats);
router.get("/dashboard/stats", authenticate, getDashboardStats);

export default router;
