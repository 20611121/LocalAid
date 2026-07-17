import { Router, type IRouter } from "express";
import { z } from "zod";
import { Campaign, User } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";
import { authorizeSuperAdmin, authorizeAdmin } from "../middlewares/authorize.js";
import { notifyCampaignUpdate, notifyNewActivity } from "../lib/notify.js";
import { createNotification } from "../lib/notification-helper.js";

const router: IRouter = Router();

const VALID_CAMPAIGN_STATUSES = [
  "draft",
  "published",
  "ongoing",
  "active",
  "FINISHED",
  "completed",
] as const;

const createCampaignSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  category: z.string().min(1, "Category is required"),
  district: z.string().min(1, "District is required"),
  status: z.enum(VALID_CAMPAIGN_STATUSES).optional().default("draft"),
  eventDate: z.string().optional(),
  maxVolunteers: z.number().min(1).optional(),
  location: z
    .object({
      address: z.string().optional(),
      district: z.string().optional(),
      lat: z.number().optional(),
      lng: z.number().optional(),
    })
    .optional(),
  tags: z.array(z.string()).optional(),
  photos: z.array(z.string()).optional(),
});

const updateCampaignSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  district: z.string().min(1).optional(),
  status: z.enum(VALID_CAMPAIGN_STATUSES).optional(),
  eventDate: z.string().optional(),
  maxVolunteers: z.number().min(1).optional(),
  location: z
    .object({
      address: z.string().optional(),
      district: z.string().optional(),
      lat: z.number().optional(),
      lng: z.number().optional(),
    })
    .optional(),
  tags: z.array(z.string()).optional(),
  photos: z.array(z.string()).optional(),
});

// GET /campaigns — all authenticated users
router.get("/campaigns", authenticate, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20;
    const page = parseInt(req.query.page as string) || 1;
    const skip = (page - 1) * limit;

    const query: any = {};
    if (req.query.status) {
      const statusVal = Array.isArray(req.query.status)
        ? (req.query.status[0] as string)
        : (req.query.status as string);
      
      if (statusVal === "active") {
        query.status = { $in: ["published", "ongoing", "active"] };
      } else {
        query.status = statusVal;
      }
    }

    const campaigns = await Campaign.find(query)
      .sort({ eventDate: 1 })
      .skip(skip)
      .limit(limit);
    const total = await Campaign.countDocuments(query);

    return res.json({
      data: campaigns,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to fetch campaigns" });
  }
});

// GET /campaigns/joined — campaigns joined by current user
router.get("/campaigns/joined", authenticate, async (req, res) => {
  try {
    const currentUser = req.user!;
    const campaigns = await Campaign.find({
      "participants.userId": currentUser.id,
    })
      .sort({ eventDate: 1 })
      .lean();
    return res.json({ data: campaigns || [] });
  } catch (error) {
    console.error("[GET /campaigns/joined] Error:", error);
    return res.status(500).json({ error: "Failed to fetch joined campaigns" });
  }
});

// GET /campaigns/:id
router.get("/campaigns/:id", authenticate, async (req, res) => {
  try {
    const campaign = await Campaign.findOne({ id: req.params.id });
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });
    return res.json(campaign);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to fetch campaign" });
  }
});

// POST /campaigns — admin & superadmin can create
router.post(
  "/campaigns",
  authenticate,
  authorizeAdmin(),
  async (req, res) => {
    try {
      const parsed = createCampaignSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues.map((i) => i.message).join("; "),
          details: parsed.error.format(),
        });
      }

      const id = `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const ngoId = req.user!.id;
      const ngoName = req.user!.name || "NGO";

      const campaignData = {
        ...parsed.data,
        id,
        ngoId,
        ngoName,
        createdAt: new Date().toISOString(),
      };

      const newCampaign = new Campaign(campaignData);
      await newCampaign.save();

      notifyCampaignUpdate(newCampaign.toObject ? newCampaign.toObject() : newCampaign);
      notifyNewActivity({ type: "campaign_created", title: campaignData.title, ngoId });

      await createNotification({
        userId: ngoId,
        type: "new_campaign",
        title: "Campaign Created",
        message: `Your campaign "${campaignData.title}" has been created successfully.`,
      });

      return res.status(201).json(newCampaign);
    } catch (error) {
      console.error("Error creating campaign:", error);
      return res.status(500).json({ error: "Failed to create campaign" });
    }
  },
);

// PUT /campaigns/:id — admin & superadmin can update
router.put(
  "/campaigns/:id",
  authenticate,
  authorizeAdmin(),
  async (req, res) => {
    try {
      const existing = await Campaign.findOne({ id: req.params.id });
      if (!existing)
        return res.status(404).json({ error: "Campaign not found" });

      const parsed = updateCampaignSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues.map((i) => i.message).join("; "),
          details: parsed.error.format(),
        });
      }

      const updatedData: any = { ...parsed.data };
      if (updatedData.status === "FINISHED" && existing.status !== "FINISHED") {
        updatedData.finishedAt = new Date().toISOString();
      } else if (
        updatedData.status &&
        updatedData.status !== "FINISHED" &&
        existing.status === "FINISHED"
      ) {
        updatedData.finishedAt = "";
      }

      const updatedCampaign = await Campaign.findOneAndUpdate(
        { id: req.params.id },
        { $set: updatedData },
        { new: true },
      );
      if (!updatedCampaign)
        return res.status(404).json({ error: "Campaign not found" });

      notifyCampaignUpdate(updatedCampaign);

      if (updatedData.status && updatedData.status !== existing.status) {
        const participants = (existing.participants || []) as any[];
        for (const p of participants) {
          await createNotification({
            userId: p.userId,
            type: "status_update",
            title: "Campaign Update",
            message: `Campaign "${existing.title}" status changed to ${updatedData.status}.`,
          });
        }
      }

      return res.json(updatedCampaign);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Failed to update campaign" });
    }
  },
);

// DELETE /campaigns/:id — superadmin only
router.delete(
  "/campaigns/:id",
  authenticate,
  authorizeSuperAdmin(),
  async (req, res) => {
    try {
      const deleted = await Campaign.findOneAndDelete({ id: req.params.id });
      if (!deleted)
        return res.status(404).json({ error: "Campaign not found" });
      notifyCampaignUpdate({ id: req.params.id, deleted: true });
      return res.json({ message: "Campaign deleted successfully" });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Failed to delete campaign" });
    }
  },
);

router.post("/campaigns/:id/join", authenticate, async (req, res) => {
  try {
    const currentUser = req.user!;
    if (!["citizen", "volunteer"].includes(currentUser.role)) {
      return res
        .status(403)
        .json({ error: "Only citizens and volunteers can join campaigns" });
    }

    const participant = {
      userId: currentUser.id,
      name: currentUser.name || currentUser.email || "Participant",
      role: currentUser.role,
      joinedAt: new Date().toISOString(),
    };

    const campaign = await Campaign.findOneAndUpdate(
      {
        id: req.params.id,
        status: { $in: ["published", "ongoing"] },
        "participants.userId": { $ne: currentUser.id },
        $expr: {
          $or: [
            { $lte: ["$maxVolunteers", 0] },
            { $lt: ["$registeredCount", "$maxVolunteers"] },
          ],
        },
      },
      {
        $push: { participants: participant },
        $inc: { registeredCount: 1 },
      },
      { new: true },
    );

    if (campaign) {
      await createNotification({
        userId: campaign.ngoId,
        type: "volunteer_matched",
        title: "New Participant",
        message: `${participant.name} has joined your campaign "${campaign.title}".`,
      });
      notifyCampaignUpdate(campaign);
      return res.json({
        message: "You have joined the campaign successfully!",
        campaign,
      });
    }

    const existing = await Campaign.findOne({ id: req.params.id });
    if (!existing) return res.status(404).json({ error: "Campaign not found" });
    if (!["published", "ongoing"].includes(existing.status)) {
      return res
        .status(400)
        .json({ error: "This campaign is not open for joining" });
    }
    const alreadyJoined = (existing.participants || []).some(
      (p: any) => p.userId === currentUser.id,
    );
    if (alreadyJoined) {
      return res.status(409).json({
        error: "You have already joined this campaign",
        campaign: existing,
      });
    }
    if (
      existing.maxVolunteers > 0 &&
      existing.registeredCount >= existing.maxVolunteers
    ) {
      return res.status(409).json({ error: "This campaign is already full" });
    }

    return res.status(409).json({ error: "Unable to join campaign right now" });
  } catch (error) {
    console.error("[POST /campaigns/:id/join] Error:", error);
    return res.status(500).json({ error: "Failed to join campaign" });
  }
});

router.get("/volunteers", authenticate, async (_req, res) => {
  try {
    const volunteers = await User.find({ role: "volunteer" })
      .select(
        "id name email avatar skills completedTaskCount totalHoursContributed rating isVerified location",
      )
      .sort({ completedTaskCount: -1, totalHoursContributed: -1, name: 1 })
      .lean();

    return res.json({
      data: volunteers.map((volunteer: any) => ({
        ...volunteer,
        district: volunteer.location?.district || volunteer.district || "",
      })),
    });
  } catch (error) {
    console.error("[GET /volunteers] Error:", error);
    return res.status(500).json({ error: "Failed to fetch volunteers" });
  }
});

// GET /campaigns/:id/participants
router.get("/campaigns/:id/participants", authenticate, async (req, res) => {
  try {
    const campaign = await Campaign.findOne({ id: req.params.id }).lean();
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });

    // Fetch full user details for participants
    const participantUserIds = (campaign.participants || []).map(
      (p: any) => p.userId,
    );
    const users = await User.find({ id: { $in: participantUserIds } }).lean();
    const userMap = users.reduce((acc: any, u: any) => {
      acc[u.id] = u;
      return acc;
    }, {});

    // For volunteers, we also want to fetch their tasks, but let's just count them here
    // or return their tasks if they are volunteers
    const volunteerIds = (campaign.participants || [])
      .filter((p: any) => p.role === "volunteer")
      .map((p: any) => p.userId);

    const tasks = await import("@workspace/mongodb")
      .then((m) => m.Request)
      .then((Request) =>
        Request.find({ assignedVolunteerId: { $in: volunteerIds } }).lean(),
      );

    const taskMap = tasks.reduce((acc: any, t: any) => {
      if (!acc[t.assignedVolunteerId]) acc[t.assignedVolunteerId] = [];
      acc[t.assignedVolunteerId].push(t);
      return acc;
    }, {});

    const enrichedParticipants = (campaign.participants || []).map((p: any) => {
      const userDetails = userMap[p.userId] || {};
      const volunteerTasks =
        p.role === "volunteer" ? taskMap[p.userId] || [] : undefined;

      let taskStats;
      if (p.role === "volunteer") {
        taskStats = {
          assigned: volunteerTasks.length,
          pending: volunteerTasks.filter((t: any) => t.status === "submitted")
            .length,
          inProgress: volunteerTasks.filter(
            (t: any) => t.status === "accepted" || t.status === "in_progress",
          ).length,
          completed: volunteerTasks.filter((t: any) => t.status === "completed")
            .length,
          finished: volunteerTasks.filter((t: any) => t.status === "FINISHED")
            .length,
        };
      }

      return {
        ...p,
        email: userDetails.email,
        phone: userDetails.phone,
        avatar: userDetails.avatar,
        taskStats,
        tasks: volunteerTasks, // Optional: include full tasks if needed for "View Tasks"
      };
    });

    return res.json({ data: enrichedParticipants });
  } catch (error) {
    console.error("[GET /campaigns/:id/participants] Error:", error);
    return res.status(500).json({ error: "Failed to fetch participants" });
  }
});

export default router;
