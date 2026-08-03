import { Router, type IRouter } from "express";
import mongoose from "mongoose";

import { authenticate } from "../middlewares/auth.js";
import { success, error as apiError } from "../lib/response.js";

const router: IRouter = Router();

const ACTIVE_REQUEST_STATUSES = ["submitted", "in_progress", "accepted", "assigned"];
const RESOLVED_REQUEST_STATUSES = ["completed", "resolved", "FINISHED"];
const ACTIVE_CAMPAIGN_STATUSES = ["published", "ongoing", "active"];
const COMPLETED_CAMPAIGN_STATUSES = ["FINISHED", "completed"];

const getDashboardStats = async (req: any, res: any) => {
  try {
    const currentUser = req.user!;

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

      return res.json(success({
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
      }));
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

      return res.json(success({
        myRequests,
        myPending,
        myResolved,
        myRequestStatusCounts,
        myRecentRequests,
        myCampaignCount,
        myActiveCampaigns,
        myCompletedCampaigns,
        myRecentCampaigns: myCampaigns,
      }));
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

      return res.json(success({
        myRequests: myAssignedTasks + myCompletedTasks,
        myActiveTasks: myAssignedTasks,
        myCompletedTasks,
        myTaskStatusCounts,
        myRecentTasks,
        myCampaignCount,
        myActiveCampaigns,
        myCompletedCampaigns,
        myRecentCampaigns: myCampaigns,
      }));
    }

    return res.json(success({ message: "Dashboard not available for this role" }));
  } catch (error) {
    console.error("[GET /dashboard/stats] Error:", error);
    return res.status(500).json(apiError("Failed to fetch dashboard data"));
  }
};

// Expose both /dashboard and /dashboard/stats
router.get("/dashboard", authenticate, getDashboardStats);
router.get("/dashboard/stats", authenticate, getDashboardStats);

export default router;
