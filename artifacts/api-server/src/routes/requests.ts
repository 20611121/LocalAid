import { Router, type IRouter } from "express";
import { z } from "zod";
import { Request as AidRequest, User } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";
import { authorizeSuperAdmin } from "../middlewares/authorize.js";
import { notifyRequestUpdate, notifyNewActivity } from "../lib/notify.js";
import { notifyUser } from "../lib/notification-helper.js";
import { success, created, error as apiError, paginated } from "../lib/response.js";
import { logger } from "../lib/logger.js";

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

    return res.json(
      paginated(requests || [], { total, page, limit, totalPages: Math.ceil(total / limit) }),
    );
  } catch (error) {
    logger.error({ err: error }, "[GET /requests] Error");
    return res.status(500).json(apiError("Failed to fetch requests"));
  }
});

// GET /requests/:id
router.get("/requests/:id", authenticate, async (req, res) => {
  try {
    const request = await AidRequest.findOne({ id: req.params.id }).lean();
    if (!request) return res.status(404).json(apiError("Request not found"));

    const currentUser = req.user!;
    if (currentUser.role === "citizen" && request.citizenId !== currentUser.id) {
      return res.status(403).json(apiError("Forbidden: not your request"));
    }

    if (currentUser.role === "volunteer") {
      const isAssigned = request.assignedVolunteerId === currentUser.id;
      const isOpen =
        request.status === "submitted" &&
        !request.assignedVolunteerId;
      if (!isAssigned && !isOpen) {
        return res
          .status(403)
          .json(apiError("Forbidden: not your assigned task"));
      }
    }

    return res.json(success(request));
  } catch (error) {
    logger.error({ err: error }, "[GET /requests/:id] Error");
    return res.status(500).json(apiError("Failed to fetch request"));
  }
});

// POST /requests — citizens, ngo, admin & superadmin can create
router.post("/requests", authenticate, async (req, res) => {
  if (!["citizen", "ngo", "admin", "superadmin"].includes(req.user?.role || "")) {
    return res.status(403).json(apiError("Forbidden: cannot create requests"));
  }

  const parsed = createRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json(
      apiError(parsed.error.issues.map((i) => i.message).join("; ")),
    );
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

    await notifyUser({
      userId,
      type: "new_task",
      title: "Task Created",
      message: `Your task "${requestData.title}" has been submitted successfully.`,
      push: true,
      data: { taskId: requestId },
    });

    try {
      const volunteers = await User.find({ role: "volunteer" }).select("id").lean();
      const volunteerIds = (volunteers as any[]).filter((v: any) => v.id !== userId).map((v: any) => v.id);
      for (const vid of volunteerIds) {
        await notifyUser({
          userId: vid,
          type: "new_task",
          title: "New Task Available",
          message: `A new task "${requestData.title}" has been submitted and is available for acceptance.`,
          push: true,
          data: { taskId: requestId },
        });
      }
    } catch (err) {
      logger.error({ err }, "[Notification] Failed to notify volunteers");
    }

    return res
      .status(201)
      .json(
        created(
          newRequest.toObject ? { ...newRequest.toObject() } : newRequest,
        ),
      );
  } catch (error) {
    logger.error({ err: error }, "[POST /requests] Error");
    return res.status(500).json(apiError("Failed to create request"));
  }
});

// PUT /requests/:id — role-based update
router.put("/requests/:id", authenticate, async (req, res) => {
  try {
    const id = req.params.id;
    const currentUser = req.user!;
    const existing = await AidRequest.findOne({ id });

    if (!existing) return res.status(404).json(apiError("Request not found"));

    const parsed = updateRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(
        apiError(parsed.error.issues.map((i) => i.message).join("; ")),
      );
    }

    const body = parsed.data;
    const now = new Date().toISOString();

    // Permission checks
    if (
      currentUser.role === "citizen" &&
      existing.citizenId !== currentUser.id
    ) {
      return res.status(403).json(apiError("Forbidden: not your request"));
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
        return res.status(403).json(
          apiError(
            "Forbidden: volunteers can only accept open tasks or update their own tasks",
          ),
        );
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

      // "FINISHED" is stored verbatim and treated as a completed status
      const isCompletedStatus = ["completed", "resolved", "FINISHED"].includes(
        updatedData.status,
      );
      const wasAlreadyCompleted = ["completed", "resolved", "FINISHED"].includes(
        existing.status,
      );

      if (isCompletedStatus && !wasAlreadyCompleted) {
        updatedData.completedAt = now;
        updatedData.finishedAt = now;
        const volunteerId =
          updatedData.assignedVolunteerId || existing.assignedVolunteerId;
        if (volunteerId) {
          await User.findOneAndUpdate(
            { id: volunteerId },
            { $inc: { completedTaskCount: 1 } },
          );
        }
      } else if (!isCompletedStatus && wasAlreadyCompleted) {
        updatedData.completedAt = "";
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
        await notifyUser({
          userId: citizenId,
          type: "volunteer_matched",
          title: "Volunteer Matched",
          message: `A volunteer has accepted your task "${taskTitle}".`,
          push: true,
          data: { taskId: id },
        });
      } else if (isCompletedStatus && !wasAlreadyCompleted && citizenId) {
        await notifyUser({
          userId: citizenId,
          type: "request_completed",
          title: "Task Completed",
          message: `Your task "${taskTitle}" has been completed.`,
          push: true,
          data: { taskId: id },
        });
      } else if (updatedData.status === "cancelled") {
        if (citizenId) {
          await notifyUser({
            userId: citizenId,
            type: "status_update",
            title: "Task Cancelled",
            message: `Your task "${taskTitle}" has been cancelled.`,
            push: true,
            data: { taskId: id },
          });
        }
        if (volunteerId && volunteerId !== citizenId) {
          await notifyUser({
            userId: volunteerId,
            type: "status_update",
            title: "Task Cancelled",
            message: `Task "${taskTitle}" has been cancelled.`,
            push: true,
            data: { taskId: id },
          });
        }
      }
    }

    const updatedRequest = await AidRequest.findOneAndUpdate(
      conditions,
      { $set: updatedData },
      { new: true },
    );

    if (!updatedRequest) {
      return res.status(409).json(
        apiError("Request already assigned or not found", "RACE_CONDITION_PREVENTED"),
      );
    }

    notifyRequestUpdate(updatedRequest);

    return res.json(success(updatedRequest));
  } catch (error) {
    logger.error({ err: error }, "[PUT /requests/:id] Error");
    return res.status(500).json(apiError("Failed to update request"));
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
        return res.status(404).json(apiError("Request not found"));
      notifyRequestUpdate({ id, deleted: true });
      return res.json(success(null, "Request deleted successfully"));
    } catch (error) {
      logger.error({ err: error }, "[DELETE /requests/:id] Error");
      return res.status(500).json(apiError("Failed to delete request"));
    }
  },
);

export default router;
