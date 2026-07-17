import { Router, type IRouter } from "express";
import { z } from "zod";
import { Request as AidRequest, User } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";
import { authorizeSuperAdmin } from "../middlewares/authorize.js";
import { sendPushToUser } from "./notifications.js";
import { notifyRequestUpdate, notifyNewActivity } from "../lib/notify.js";
import { createNotification } from "../lib/notification-helper.js";

const router: IRouter = Router();

const createRequestSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  category: z.string().min(1, "Category is required"),
  urgency: z.number().min(1).max(5).optional(),
  location: z
    .object({
      address: z.string().optional(),
      district: z.string().optional(),
      lat: z.number().optional(),
      lng: z.number().optional(),
    })
    .optional(),
  address: z.string().optional(),
  district: z.string().optional(),
  photos: z.array(z.string()).optional(),
});

const updateRequestSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  status: z.string().optional(),
  urgency: z.number().min(1).max(5).optional(),
  assignedVolunteerId: z.string().optional(),
  assignedNgoId: z.string().optional(),
  address: z.string().optional(),
  district: z.string().optional(),
  location: z
    .object({
      address: z.string().optional(),
      district: z.string().optional(),
      lat: z.number().optional(),
      lng: z.number().optional(),
    })
    .optional(),
  timeline: z
    .array(
      z.object({
        status: z.string(),
        timestamp: z.string(),
        note: z.string().optional(),
      }),
    )
    .optional(),
  allowReassign: z.boolean().optional(),
});

// GET /requests — role-based listing
router.get("/requests", authenticate, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20;
    const page = parseInt(req.query.page as string) || 1;
    const skip = (page - 1) * limit;
    const currentUser = req.user!;

    const query: any = {};

    if (req.query.status) {
      const statusVal = Array.isArray(req.query.status)
        ? (req.query.status[0] as string)
        : (req.query.status as string);

      if (statusVal === "pending") {
        query.status = { $in: ["submitted", "in_progress", "accepted", "assigned"] };
      } else if (statusVal === "resolved") {
        query.status = { $in: ["completed", "resolved", "FINISHED"] };
      } else {
        query.status = statusVal;
      }
    }
    if (req.query.category) {
      query.category = Array.isArray(req.query.category)
        ? req.query.category[0]
        : req.query.category;
    }

    if (currentUser.role === "citizen") {
      // Citizens only see their own requests
      query.citizenId = currentUser.id;
    } else if (currentUser.role === "volunteer") {
      const openTaskQuery: any = {
        assignedVolunteerId: { $in: [null, ""] },
        status: "submitted",
      };
      if ((currentUser as any).location?.district) {
        openTaskQuery["location.district"] = (
          currentUser as any
        ).location.district;
      }
      query.$or = [openTaskQuery, { assignedVolunteerId: currentUser.id }];
    } else if (currentUser.role === "ngo") {
      // NGO/Admin role sees all requests
    }
    // superadmin sees all

    const [requests, total] = await Promise.all([
      AidRequest.find(query)
        .limit(limit)
        .skip(skip)
        .sort({ createdAt: -1 })
        .lean(),
      AidRequest.countDocuments(query),
    ]);

    return res.json({
      data: requests || [],
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("[GET /requests] Error:", error);
    return res.status(500).json({ error: "Failed to fetch requests" });
  }
});

// GET /requests/:id
router.get("/requests/:id", authenticate, async (req, res) => {
  try {
    const request = await AidRequest.findOne({ id: req.params.id }).lean();
    if (!request) return res.status(404).json({ error: "Request not found" });
    return res.json(request);
  } catch (error) {
    console.error("[GET /requests/:id] Error:", error);
    return res.status(500).json({ error: "Failed to fetch request" });
  }
});

// POST /requests — citizens, ngo, admin & superadmin can create
router.post("/requests", authenticate, async (req, res) => {
  if (!["citizen", "ngo", "admin", "superadmin"].includes(req.user?.role || "")) {
    return res.status(403).json({ error: "Forbidden: cannot create requests" });
  }

  const parsed = createRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues.map((i) => i.message).join("; "),
      details: parsed.error.format(),
    });
  }

  let requestId = "";
  try {
    const userId = req.user?.id || "unknown";
    const userName = req.user?.name || "Anonymous";
    const userRole = req.user?.role || "citizen";

    const providedId = req.body.id;
    requestId =
      providedId && providedId.startsWith("local_")
        ? providedId.replace("local_", "req-")
        : `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const requestData: any = {
      ...parsed.data,
      id: requestId,
      citizenId: userId,
      citizenName: userName,
      status: "submitted",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      timeline: [
        {
          status: "submitted",
          timestamp: new Date().toISOString(),
          note: "Request submitted",
        },
      ],
    };

    if (userRole === "ngo") {
      requestData.assignedNgoId = userId;
    }

    const newRequest = await AidRequest.create(requestData);

    notifyRequestUpdate(newRequest.toObject ? newRequest.toObject() : newRequest);
    notifyNewActivity({ type: "request_created", title: requestData.title, userId });

    await createNotification({
      userId,
      type: "new_task",
      title: "Task Created",
      message: `Your task "${requestData.title}" has been submitted successfully.`,
    });
    sendPushToUser(
      userId,
      "Task Created",
      `Your task "${requestData.title}" has been submitted successfully.`,
      { type: "new_task", taskId: requestId },
    ).catch(() => {});

    try {
      const volunteers = await User.find({ role: "volunteer" }).select("id").lean();
      const volunteerIds = (volunteers as any[]).filter((v: any) => v.id !== userId).map((v: any) => v.id);
      for (const vid of volunteerIds) {
        await createNotification({
          userId: vid,
          type: "new_task",
          title: "New Task Available",
          message: `A new task "${requestData.title}" has been submitted and is available for acceptance.`,
        });
        sendPushToUser(
          vid,
          "New Task Available",
          `A new task "${requestData.title}" is available for acceptance.`,
          { type: "new_task", taskId: requestId },
        ).catch(() => {});
      }
    } catch (err) {
      console.error("[Notification] Failed to notify volunteers:", err);
    }

    return res
      .status(201)
      .json(
        newRequest.toObject
          ? { ...newRequest.toObject(), passwordHash: undefined }
          : newRequest,
      );
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error("[POST /requests] Error:", errorMsg);
    return res
      .status(500)
      .json({ error: "Failed to create request: " + errorMsg, requestId });
  }
});

// PUT /requests/:id — role-based update
router.put("/requests/:id", authenticate, async (req, res) => {
  try {
    const id = req.params.id;
    const currentUser = req.user!;
    const existing = await AidRequest.findOne({ id });

    if (!existing) return res.status(404).json({ error: "Request not found" });

    const parsed = updateRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues.map((i) => i.message).join("; "),
        details: parsed.error.format(),
      });
    }

    const body = parsed.data;
    const now = new Date().toISOString();

    // Permission checks
    if (
      currentUser.role === "citizen" &&
      existing.citizenId !== currentUser.id
    ) {
      return res.status(403).json({ error: "Forbidden: not your request" });
    }
    // Both admin and superadmin can edit any requests in the database
    if (currentUser.role === "volunteer") {
      const isAccepting =
        existing.status === "submitted" &&
        !existing.assignedVolunteerId &&
        body.status === "accepted" &&
        body.assignedVolunteerId === currentUser.id;
      const isUpdatingOwnTask =
        existing.assignedVolunteerId === currentUser.id && !!body.status;

      if (!isAccepting && !isUpdatingOwnTask) {
        return res.status(403).json({
          error:
            "Forbidden: volunteers can only accept open tasks or update their own tasks",
        });
      }
    }

    const updatedData: any = { ...body, updatedAt: now };

    // Prevent citizen from changing sensitive fields
    if (currentUser.role === "citizen") {
      delete updatedData.assignedVolunteerId;
      delete updatedData.assignedNgoId;
    }

    let conditions: any = { id };
    if (currentUser.role === "volunteer" && updatedData.assignedVolunteerId) {
      conditions.assignedVolunteerId = { $in: [null, ""] };
      conditions.status = "submitted";
    } else if (updatedData.assignedVolunteerId && !body.allowReassign) {
      conditions.assignedVolunteerId = { $exists: false };
    }

    if (updatedData.status && updatedData.status !== existing.status) {
      updatedData.timeline = [
        ...(Array.isArray(existing.timeline) ? existing.timeline : []),
        {
          status: updatedData.status,
          timestamp: now,
          note: `Status changed to ${updatedData.status}`,
        },
      ];

      const isCompletedStatus = ["completed", "resolved"].includes(
        updatedData.status,
      );
      const wasAlreadyCompleted = ["completed", "resolved"].includes(
        existing.status,
      );

      const isFinishedStatus = updatedData.status === "FINISHED";
      const wasAlreadyFinished = existing.status === "FINISHED";

      if (isCompletedStatus && !wasAlreadyCompleted) {
        updatedData.completedAt = now;
      } else if (!isCompletedStatus && wasAlreadyCompleted) {
        updatedData.completedAt = "";
      }

      if (isFinishedStatus && !wasAlreadyFinished) {
        updatedData.finishedAt = now;
        const volunteerId =
          updatedData.assignedVolunteerId || existing.assignedVolunteerId;
        if (volunteerId) {
          await User.findOneAndUpdate(
            { id: volunteerId },
            { $inc: { completedTaskCount: 1 } },
          );
        }
      } else if (!isFinishedStatus && wasAlreadyFinished) {
        updatedData.finishedAt = "";
        const volunteerId =
          updatedData.assignedVolunteerId || existing.assignedVolunteerId;
        if (volunteerId) {
          await User.findOneAndUpdate(
            { id: volunteerId },
            { $inc: { completedTaskCount: -1 } },
          );
        }
      }

      const citizenId = existing.citizenId || updatedData.citizenId;
      const volunteerId =
        updatedData.assignedVolunteerId || existing.assignedVolunteerId;
      const taskTitle = updatedData.title || existing.title || "Task";

      if (updatedData.status === "accepted" && citizenId) {
        await createNotification({
          userId: citizenId,
          type: "volunteer_matched",
          title: "Volunteer Matched",
          message: `A volunteer has accepted your task "${taskTitle}".`,
        });
        sendPushToUser(
          citizenId,
          "Volunteer Matched",
          `A volunteer has accepted your task "${taskTitle}".`,
          { type: "volunteer_matched", taskId: id },
        ).catch(() => {});
      } else if (isCompletedStatus && !wasAlreadyCompleted && citizenId) {
        await createNotification({
          userId: citizenId,
          type: "request_completed",
          title: "Task Completed",
          message: `Your task "${taskTitle}" has been completed.`,
        });
        sendPushToUser(
          citizenId,
          "Task Completed",
          `Your task "${taskTitle}" has been completed.`,
          { type: "request_completed", taskId: id },
        ).catch(() => {});
      } else if (isFinishedStatus && !wasAlreadyFinished) {
        if (citizenId) {
          await createNotification({
            userId: citizenId,
            type: "status_update",
            title: "Task Finished",
            message: `Your task "${taskTitle}" is now finished.`,
          });
          sendPushToUser(
            citizenId,
            "Task Finished",
            `Your task "${taskTitle}" is now finished.`,
            { type: "status_update", taskId: id },
          ).catch(() => {});
        }
        if (volunteerId && volunteerId !== citizenId) {
          await createNotification({
            userId: volunteerId,
            type: "status_update",
            title: "Task Finished",
            message: `Task "${taskTitle}" has been marked as finished.`,
          });
          sendPushToUser(
            volunteerId,
            "Task Finished",
            `Task "${taskTitle}" has been marked as finished.`,
            { type: "status_update", taskId: id },
          ).catch(() => {});
        }
      } else if (updatedData.status === "cancelled") {
        if (citizenId) {
          await createNotification({
            userId: citizenId,
            type: "status_update",
            title: "Task Cancelled",
            message: `Your task "${taskTitle}" has been cancelled.`,
          });
          sendPushToUser(
            citizenId,
            "Task Cancelled",
            `Your task "${taskTitle}" has been cancelled.`,
            { type: "status_update", taskId: id },
          ).catch(() => {});
        }
        if (volunteerId && volunteerId !== citizenId) {
          await createNotification({
            userId: volunteerId,
            type: "status_update",
            title: "Task Cancelled",
            message: `Task "${taskTitle}" has been cancelled.`,
          });
          sendPushToUser(
            volunteerId,
            "Task Cancelled",
            `Task "${taskTitle}" has been cancelled.`,
            { type: "status_update", taskId: id },
          ).catch(() => {});
        }
      }
    }

    const updatedRequest = await AidRequest.findOneAndUpdate(
      conditions,
      { $set: updatedData },
      { new: true },
    );

    if (!updatedRequest) {
      return res.status(409).json({
        error: "Request already assigned or not found",
        code: "RACE_CONDITION_PREVENTED",
      });
    }

    notifyRequestUpdate(updatedRequest);

    return res.json(updatedRequest);
  } catch (error) {
    console.error("[PUT /requests/:id] Error:", error);
    return res.status(500).json({ error: "Failed to update request" });
  }
});

// DELETE /requests/:id — superadmin only
router.delete(
  "/requests/:id",
  authenticate,
  authorizeSuperAdmin(),
  async (req, res) => {
    try {
      const id = req.params.id;
      const deletedRequest = await AidRequest.findOneAndDelete({ id });
      if (!deletedRequest)
        return res.status(404).json({ error: "Request not found" });
      notifyRequestUpdate({ id, deleted: true });
      return res.json({ message: "Request deleted successfully", id });
    } catch (error) {
      console.error("[DELETE /requests/:id] Error:", error);
      return res.status(500).json({ error: "Failed to delete request" });
    }
  },
);

export default router;
