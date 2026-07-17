import { Router, type IRouter } from "express";
import { User, isMongoConnected, getFallbackStorage } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";

const router: IRouter = Router();

interface VolunteerScore {
  volunteerId: string;
  name: string;
  email: string;
  district: string;
  score: number;
  experienceMatch: boolean;
  sameDistrict: boolean;
  activeAssignments: number;
}

interface AutoRouteResult {
  taskId: string;
  taskCategory: string;
  taskPriority: number;
  taskDistrict: string;
  recommendedAction: "assign" | "escalate" | "defer";
  recommendations: VolunteerScore[];
  message: string;
}

function scoreVolunteer(
  volunteer: any,
  taskCategory: string,
  taskDistrict: string,
  allRequests: any[],
  completedCategories: Map<string, number>,
): VolunteerScore {
  let score = 0;
  let experienceMatch = false;
  let sameDistrict = false;

  const volunteerCompletedCount = completedCategories.get(volunteer.id) || 0;
  if (volunteerCompletedCount > 0) {
    score += 3;
    experienceMatch = true;
  }

  const volunteerDistrict =
    volunteer.location?.district || (volunteer as any).locationDistrict || "";
  if (volunteerDistrict && taskDistrict && volunteerDistrict === taskDistrict) {
    score += 2;
    sameDistrict = true;
  }

  const activeAssignments = allRequests.filter(
    (r: any) =>
      r.assignedVolunteerId === volunteer.id &&
      ["submitted", "in_progress", "accepted", "assigned"].includes(r.status),
  ).length;
  const maxActiveSlots = 5;
  if (activeAssignments < maxActiveSlots) {
    score += 1;
  }

  return {
    volunteerId: volunteer.id,
    name: volunteer.name,
    email: volunteer.email,
    district: volunteerDistrict || "unknown",
    score,
    experienceMatch,
    sameDistrict,
    activeAssignments,
  };
}

function determineRecommendedAction(
  priority: number,
  availableVolunteers: VolunteerScore[],
): "assign" | "escalate" | "defer" {
  if (priority <= 1 && availableVolunteers.length > 0) {
    return "assign";
  }
  if (priority <= 2 && availableVolunteers.length > 0) {
    return "assign";
  }
  if (priority >= 4) {
    return "escalate";
  }
  if (availableVolunteers.length === 0) {
    return "defer";
  }
  return "assign";
}

function getFallbackAutoRoute(taskId: string): AutoRouteResult {
  const storage = getFallbackStorage();
  const allRequests = Object.values(storage.data.requests || {});
  const allUsers = Object.values(storage.data.users || {});

  const task = allRequests.find((r: any) => r.id === taskId) as any;
  if (!task) {
    return {
      taskId,
      taskCategory: "unknown",
      taskPriority: 3,
      taskDistrict: "unknown",
      recommendedAction: "defer",
      recommendations: [],
      message: "Task not found",
    };
  }

  const taskCategory = task.category || "general";
  const taskPriority = task.urgency || 3;
  const taskDistrict =
    task.district || task.location?.district || "unknown";

  const activeRequestStatuses = [
    "submitted",
    "in_progress",
    "accepted",
    "assigned",
  ];
  const completedRequestStatuses = ["completed", "resolved", "FINISHED"];

  const completedCategories = new Map<string, number>();
  for (const req of allRequests) {
    const r = req as any;
    if (
      completedRequestStatuses.includes(r.status) &&
      r.assignedVolunteerId
    ) {
      const current = completedCategories.get(r.assignedVolunteerId) || 0;
      completedCategories.set(r.assignedVolunteerId, current + 1);
    }
  }

  const volunteers = allUsers.filter(
    (u: any) => u.role === "volunteer" && u.accountStatus === "active",
  );

  const activeRequests = allRequests.filter((r: any) =>
    activeRequestStatuses.includes(r.status),
  );

  const scored: VolunteerScore[] = volunteers.map((v: any) =>
    scoreVolunteer(v, taskCategory, taskDistrict, activeRequests, completedCategories),
  );

  scored.sort((a, b) => b.score - a.score);
  const top3 = scored.slice(0, 3);

  const recommendedAction = determineRecommendedAction(taskPriority, top3);

  return {
    taskId,
    taskCategory,
    taskPriority,
    taskDistrict,
    recommendedAction,
    recommendations: top3,
    message:
      top3.length > 0
        ? `Found ${top3.length} volunteer(s) for this task`
        : "No active volunteers available",
  };
}

const autoRouteTask = async (req: any, res: any) => {
  try {
    const { taskId } = req.body;

    if (!taskId) {
      return res.status(400).json({ error: "taskId is required" });
    }

    if (!isMongoConnected()) {
      const result = getFallbackAutoRoute(taskId);
      return res.json(result);
    }

    const MongoRequest = (await import("mongoose")).default.model("Request");
    const task = await MongoRequest.findOne({ id: taskId });

    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }

    const taskCategory = (task as any).category || "general";
    const taskPriority = (task as any).urgency || 3;
    const taskDistrict =
      (task as any).district || (task as any).location?.district || "unknown";

    const activeRequestStatuses = [
      "submitted",
      "in_progress",
      "accepted",
      "assigned",
    ];
    const completedRequestStatuses = [
      "completed",
      "resolved",
      "FINISHED",
    ];

    const [activeRequests, completedRequests, volunteers] = await Promise.all([
      MongoRequest.find({
        status: { $in: activeRequestStatuses },
      }).lean(),
      MongoRequest.find({
        status: { $in: completedRequestStatuses },
        assignedVolunteerId: { $exists: true, $ne: null },
      }).lean(),
      User.find({
        role: "volunteer",
        accountStatus: "active",
      }).lean(),
    ]);

    const completedCategories = new Map<string, number>();
    for (const req of completedRequests as any[]) {
      if (req.assignedVolunteerId) {
        const current =
          completedCategories.get(req.assignedVolunteerId) || 0;
        completedCategories.set(req.assignedVolunteerId, current + 1);
      }
    }

    const scored: VolunteerScore[] = (volunteers as any[]).map((v) =>
      scoreVolunteer(
        v,
        taskCategory,
        taskDistrict,
        activeRequests as any[],
        completedCategories,
      ),
    );

    scored.sort((a, b) => b.score - a.score);
    const top3 = scored.slice(0, 3);

    const recommendedAction = determineRecommendedAction(taskPriority, top3);

    const result: AutoRouteResult = {
      taskId,
      taskCategory,
      taskPriority,
      taskDistrict,
      recommendedAction,
      recommendations: top3,
      message:
        top3.length > 0
          ? `Found ${top3.length} volunteer(s) for this task`
          : "No active volunteers available",
    };

    return res.json(result);
  } catch (error) {
    console.error("[POST /tasks/auto-route] Error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

router.post("/tasks/auto-route", authenticate, autoRouteTask);

export default router;
