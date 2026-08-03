import { Router, type IRouter } from "express";
import { z } from "zod";
import { Request as AidRequest, Campaign, User } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";
import { authorizeAdmin } from "../middlewares/authorize.js";
import { notifyUser } from "../lib/notification-helper.js";
import { success, error as apiError } from "../lib/response.js";

const router: IRouter = Router();

const assignTaskSchema = z.object({
  taskId: z.string().min(1),
  volunteerId: z.string().min(1),
});

const assignCampaignSchema = z.object({
  campaignId: z.string().min(1),
  userId: z.string().min(1),
  role: z.enum(["citizen", "volunteer"]),
});

// POST /assign-task — assign a volunteer to a task
router.post(
  "/assign-task",
  authenticate,
  authorizeAdmin(),
  async (req, res) => {
    const parsed = assignTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(
        apiError(parsed.error.issues.map((i) => i.message).join("; ")),
      );
    }

    const { taskId, volunteerId } = parsed.data;

    try {
      const task = await AidRequest.findOne({ id: taskId });
      if (!task) return res.status(404).json(apiError("Task not found"));

      const volunteer = await User.findOne({ id: volunteerId, role: "volunteer" });
      if (!volunteer) return res.status(404).json(apiError("Volunteer not found"));

      const updated = await AidRequest.findOneAndUpdate(
        { id: taskId },
        {
          $set: {
            assignedVolunteerId: volunteerId,
            status: task.status === "submitted" ? "assigned" : task.status,
            updatedAt: new Date().toISOString(),
          },
        },
        { new: true },
      );

      if (!updated) return res.status(500).json(apiError("Failed to assign task"));

        await notifyUser({
          userId: volunteerId,
          type: "task_assigned",
          title: "Task Assigned",
          message: `You have been assigned to task "${task.title}".`,
          data: { taskId },
          push: true,
        });

        if (task.citizenId) {
          await notifyUser({
            userId: task.citizenId,
            type: "volunteer_matched",
            title: "Volunteer Assigned",
            message: `A volunteer has been assigned to your task "${task.title}".`,
            data: { taskId },
            push: true,
          });
        }

      return res.json(success({ message: "Task assigned successfully", task: updated }));
    } catch (error) {
      console.error("[POST /assign-task] Error:", error);
      return res.status(500).json(apiError("Failed to assign task"));
    }
  },
);

// POST /assign-campaign — assign a user to a campaign
router.post(
  "/assign-campaign",
  authenticate,
  authorizeAdmin(),
  async (req, res) => {
    const parsed = assignCampaignSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(
        apiError(parsed.error.issues.map((i) => i.message).join("; ")),
      );
    }

    const { campaignId, userId, role } = parsed.data;

    try {
      const campaign = await Campaign.findOne({ id: campaignId });
      if (!campaign) return res.status(404).json(apiError("Campaign not found"));

      const user = await User.findOne({ id: userId });
      if (!user) return res.status(404).json(apiError("User not found"));

      const alreadyAssigned = (campaign.participants || []).some(
        (p: any) => p.userId === userId,
      );
      if (alreadyAssigned) {
        return res.status(409).json(apiError("User already assigned to this campaign"));
      }

      const participant = {
        userId,
        name: user.name || "Participant",
        role,
        joinedAt: new Date().toISOString(),
      };

      const updated = await Campaign.findOneAndUpdate(
        { id: campaignId },
        {
          $push: { participants: participant },
          $inc: { registeredCount: 1 },
        },
        { new: true },
      );

      if (!updated) return res.status(500).json(apiError("Failed to assign campaign"));

      await notifyUser({
        userId,
        type: "new_participant",
        title: "Campaign Assigned",
        message: `You have been assigned to campaign "${campaign.title}".`,
        data: { campaignId },
        push: true,
      });

      return res.json(success({ message: "User assigned to campaign successfully", campaign: updated }));
    } catch (error) {
      console.error("[POST /assign-campaign] Error:", error);
      return res.status(500).json(apiError("Failed to assign campaign"));
    }
  },
);

export default router;
