import { Router, type IRouter, type Request } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "path";
import fs from "fs";
import { User } from "@workspace/mongodb";
import { authenticate } from "../middlewares/auth.js";
import {
  authorizeSuperAdmin,
  authorizeAdmin,
} from "../middlewares/authorize.js";
import { createUserDisplayId, withDisplayId } from "../lib/display-id.js";
import { notifyUserUpdate } from "../lib/notify.js";
import { success, created, error as apiError, paginated } from "../lib/response.js";

const router: IRouter = Router();

const uploadsDir = path.resolve("uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) =>
    cb(null, `avatar-${Date.now()}${path.extname(file.originalname)}`),
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

const userUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  avatar: z.string().url().optional(),
  phone: z.string().optional(),
  skills: z.array(z.string()).optional(),
  location: z
    .object({
      lat: z.number().optional(),
      lng: z.number().optional(),
      address: z.string().optional(),
      district: z.string().optional(),
    })
    .optional(),
  notificationPrefs: z
    .object({
      statusUpdates: z.boolean().optional(),
      newAssignments: z.boolean().optional(),
      campaigns: z.boolean().optional(),
      digest: z.boolean().optional(),
    })
    .optional(),
  privacy: z
    .object({
      showActivity: z.boolean().optional(),
      dataSharing: z.boolean().optional(),
      locationVisible: z.boolean().optional(),
    })
    .optional(),
});

const adminUserCreateSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  username: z.string().min(3).optional(),
  password: z.string().min(6).optional(),
  role: z
    .enum(["citizen", "volunteer", "ngo", "admin", "superadmin"])
    .default("citizen"),
  phone: z.string().min(1),
  location: z
    .object({
      lat: z.number().optional(),
      lng: z.number().optional(),
      address: z.string().optional(),
      district: z.string().min(1),
    })
    .default({ district: "Kathmandu" }),
});

const adminUserUpdateSchema = userUpdateSchema.extend({
  username: z.string().min(3).optional(),
  role: z.enum(["citizen", "volunteer", "ngo", "superadmin"]).optional(),
  isVerified: z.boolean().optional(),
});

// GET /users — admin/superadmin can see all users; ngo sees a limited non-sensitive list
router.get("/users", authenticate, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const page = parseInt(req.query.page as string) || 1;
    const skip = (page - 1) * limit;
    const currentUser = req.user!;

    if (
      !currentUser ||
      !["superadmin", "admin", "ngo"].includes(currentUser.role)
    ) {
      return res
        .status(403)
        .json(apiError("Forbidden: insufficient permissions"));
    }

    const query: any = {};
    if (req.query.role) {
      let roleVal = req.query.role as string;
      if (roleVal === "ngo_admin") roleVal = "ngo";
      query.role = roleVal;
    }
    if (req.query.accountStatus) {
      query.accountStatus = req.query.accountStatus as string;
    }
    if (req.query.search) {
      const s = req.query.search as string;
      query.$or = [
        { name: { $regex: s, $options: "i" } },
        { email: { $regex: s, $options: "i" } },
        { displayId: { $regex: s, $options: "i" } },
        { "location.district": { $regex: s, $options: "i" } },
      ];
    }

    const [users, total] = await Promise.all([
      User.find(query)
        .select("-passwordHash")
        .limit(limit)
        .skip(skip)
        .sort({ createdAt: -1 })
        .lean(),
      User.countDocuments(query),
    ]);

    return res.json(
      paginated(
        (users || []).map((user: any) => withDisplayId(user)),
        { total, page, limit, totalPages: Math.ceil(total / limit) },
      ),
    );
  } catch (error) {
    console.error("[GET /users] Error:", error);
    return res.status(500).json(apiError("Failed to fetch users"));
  }
});

// GET /users/profile — own profile (any authenticated user)
router.get("/users/profile", authenticate, async (req, res) => {
  try {
    const user = await User.findOne({ id: req.user?.id }).select(
      "-passwordHash",
    );
    if (!user) return res.status(404).json(apiError("User not found"));
    return res.json(success(withDisplayId(user.toObject ? user.toObject() : user)));
  } catch (error) {
    console.error(error);
    return res.status(500).json(apiError("Unable to load user profile"));
  }
});

// GET /users/:id — any authenticated user can read, NGO limited scope
router.get("/users/:id", authenticate, async (req, res) => {
  const { id } = req.params;
  try {
    const user = await User.findOne({ id }).select("-passwordHash");
    if (!user) return res.status(404).json(apiError("User not found"));

    // NGO can only view citizens and volunteers
    if (
      req.user?.role === "ngo" &&
      !["citizen", "volunteer"].includes(user.role)
    ) {
      return res.status(403).json(apiError("Forbidden"));
    }

    return res.json(success(withDisplayId(user.toObject ? user.toObject() : user)));
  } catch (error) {
    console.error(error);
    return res.status(500).json(apiError("Unable to load user profile"));
  }
});

// PUT /users/profile — own profile update (any authenticated user)
router.put("/users/profile", authenticate, async (req, res) => {
  const userId = req.user?.id;
  const parsed = userUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json(
      apiError(
        parsed.error.issues.map((i) => i.message).join("; ") ||
          "Invalid payload",
      ),
    );
  }
  try {
    const updatedUser = await User.findOneAndUpdate(
      { id: userId },
      { $set: parsed.data },
      { new: true, projection: { passwordHash: 0 } },
    );
    if (!updatedUser) return res.status(404).json(apiError("User not found"));
    notifyUserUpdate(updatedUser.toObject ? updatedUser.toObject() : updatedUser);
    return res.json(
      success({
        user: withDisplayId(
          updatedUser.toObject ? updatedUser.toObject() : updatedUser,
        ),
      }),
    );
  } catch (error) {
    console.error(error);
    return res.status(500).json(apiError("Unable to update profile"));
  }
});

// PUT /users/:id — admin/superadmin can update users
router.put(
  "/users/:id",
  authenticate,
  authorizeAdmin(),
  async (req, res) => {
    const { id } = req.params;
    const currentUser = req.user!;

    const parsed = adminUserUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json(
      apiError(
        parsed.error.issues.map((i) => i.message).join("; ") ||
          "Invalid payload",
      ),
    );
  }

  // Only superadmins can assign admin/superadmin roles
  if (parsed.data.role && ["admin", "superadmin"].includes(parsed.data.role)) {
    if (currentUser.role !== "superadmin") {
      return res.status(403).json(
        apiError("Only super admins can assign admin or super admin roles"),
      );
    }
  }

  try {
    const updatedUser = await User.findOneAndUpdate(
      { id },
      { $set: parsed.data },
      { new: true, projection: { passwordHash: 0 } },
    );
    if (!updatedUser) return res.status(404).json(apiError("User not found"));
    notifyUserUpdate(updatedUser.toObject ? updatedUser.toObject() : updatedUser);
    return res.json(
      success(
        withDisplayId(
          updatedUser.toObject ? updatedUser.toObject() : updatedUser,
        ),
      ),
    );
  } catch (error) {
    console.error(error);
    return res.status(500).json(apiError("Unable to update user profile"));
  }
});

// POST /users - superadmin only can create users
router.post("/users", authenticate, authorizeSuperAdmin(), async (req, res) => {
  const parsed = adminUserCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json(
      apiError(
        parsed.error.issues.map((i) => i.message).join("; ") ||
          "Invalid payload",
      ),
    );
  }

  try {
    const email = parsed.data.email.toLowerCase();
    const existing = await User.findOne({
      $or: [
        { email },
        ...(parsed.data.username ? [{ username: parsed.data.username }] : []),
      ],
    });
    if (existing) return res.status(409).json(apiError("User already exists"));

    const password = parsed.data.password || "changeme123";
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      ...parsed.data,
      email,
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      displayId: await createUserDisplayId(parsed.data.role),
      passwordHash,
      isVerified: true,
    });

    const obj = user.toObject();
    delete (obj as { passwordHash?: string }).passwordHash;
    notifyUserUpdate(obj);
    return res.status(201).json(created(withDisplayId(obj)));
  } catch (error) {
    console.error("[POST /users] Error:", error);
    return res.status(500).json(apiError("Failed to create user"));
  }
});

// PATCH /users/:id/status — superadmin only (suspend/inactivate/activate)
router.patch(
  "/users/:id/status",
  authenticate,
  authorizeSuperAdmin(),
  async (req, res) => {
    const { id } = req.params;
    const { accountStatus } = req.body;

    if (!accountStatus || !["active", "inactive", "suspended"].includes(accountStatus)) {
      return res.status(400).json(
        apiError("accountStatus must be one of: active, inactive, suspended"),
      );
    }

    try {
      const user = await User.findOne({ id });
      if (!user) return res.status(404).json(apiError("User not found"));

      if (user.role === "superadmin" && accountStatus !== "active") {
        const superAdminCount = await User.countDocuments({ role: "superadmin", accountStatus: "active" });
        if (superAdminCount <= 1) {
          return res.status(400).json(
            apiError("Cannot suspend or deactivate the last super admin"),
          );
        }
      }

      const updateFields: Record<string, any> = { accountStatus };
      if (accountStatus === "active") {
        updateFields.suspendedBy = null;
        updateFields.suspendedAt = null;
        updateFields.suspensionReason = null;
      } else {
        updateFields.suspendedBy = req.user!.id;
        updateFields.suspendedAt = new Date().toISOString();
        updateFields.suspensionReason = req.body.reason || null;
      }

      const updated = await User.findOneAndUpdate(
        { id },
        { $set: updateFields },
        { new: true, projection: { passwordHash: 0 } },
      );
      if (!updated) return res.status(404).json(apiError("User not found"));
      notifyUserUpdate(updated.toObject ? updated.toObject() : updated);
      return res.json(success(withDisplayId(updated.toObject ? updated.toObject() : updated)));
    } catch (error) {
      console.error("[PATCH /users/:id/status] Error:", error);
      return res.status(500).json(apiError("Failed to update user status"));
    }
  },
);

// DELETE /users/:id — superadmin only
router.delete(
  "/users/:id",
  authenticate,
  authorizeSuperAdmin(),
  async (req, res) => {
    const { id } = req.params;
    try {
      const deleted = await User.findOneAndDelete({ id });
      if (!deleted) return res.status(404).json(apiError("User not found"));
      notifyUserUpdate({ id, deleted: true });
      return res.json(success(null, "User deleted successfully"));
    } catch (error) {
      console.error(error);
      return res.status(500).json(apiError("Failed to delete user"));
    }
  },
);

// CHANGE PASSWORD — any authenticated user
router.post("/users/change-password", authenticate, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user?.id;

  if (!currentPassword || !newPassword) {
    return res
      .status(400)
      .json(apiError("Current password and new password are required"));
  }
  if (newPassword.length < 6) {
    return res
      .status(400)
      .json(apiError("New password must be at least 6 characters long"));
  }
  if (currentPassword === newPassword) {
    return res
      .status(400)
      .json(apiError("New password must be different from current password"));
  }

  try {
    const user = await User.findOne({ id: userId });
    if (!user || !user.passwordHash) {
      return res.status(404).json(apiError("User not found"));
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json(apiError("Current password is incorrect"));
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);
    user.passwordHash = hashedPassword;
    await user.save();

    return res.json(success(null, "Password changed successfully"));
  } catch (error) {
    console.error("[Auth] Change password error:", error);
    return res.status(500).json(apiError("Failed to change password"));
  }
});

// POST /users/avatar — upload profile image
router.post(
  "/users/avatar",
  authenticate,
  upload.single("avatar"),
  async (req: Request, res: any) => {
    try {
      if (!req.file) {
        return res.status(400).json(apiError("No file uploaded"));
      }
      const avatarUrl = `/uploads/${req.file.filename}`;
      const updatedUser = await User.findOneAndUpdate(
        { id: req.user?.id },
        { $set: { avatar: avatarUrl } },
        { new: true, projection: { passwordHash: 0 } },
      );
      if (!updatedUser)
        return res.status(404).json(apiError("User not found"));
      return res.json(success({ user: updatedUser, avatarUrl }));
    } catch (error) {
      console.error("[POST /users/avatar] Error:", error);
      return res.status(500).json(apiError("Failed to upload avatar"));
    }
  },
);

export default router;
