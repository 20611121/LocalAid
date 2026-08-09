import { Router, type IRouter } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "@workspace/mongodb";
import { createUserDisplayId, withDisplayId } from "../lib/display-id.js";
import { success, created, error as apiError } from "../lib/response.js";
import { logger } from "../lib/logger.js";

const router: IRouter = Router();

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error("[Auth] FATAL: JWT_SECRET environment variable is not set!");
}

const registerSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email format"),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .optional(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  phone: z.string().min(1, "Phone number is required"),
  district: z.string().min(1, "District is required"),
  role: z
    .enum(["citizen", "volunteer", "ngo"])
    .default("citizen"),
});

const loginSchema = z
  .object({
    email: z.string().min(1, "Email cannot be empty").optional(),
    username: z.string().min(1, "Username cannot be empty").optional(),
    password: z.string().min(1, "Password cannot be empty"),
  })
  .refine((data) => data.email || data.username, {
    message: "Email or username is required",
  });

async function findUserByQuery(query: { email?: string; username?: string }) {
  return User.findOne(query);
}

async function findUserByPhone(phone: string) {
  return User.findOne({ phone });
}

router.post("/auth/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json(
      apiError(
        parsed.error.issues.map((i) => i.message).join("; ") ||
          "Invalid payload",
      ),
    );
  }

  const { name, password, role, username, phone, district } = parsed.data;
  const email = parsed.data.email.toLowerCase().trim();

  try {
    const existingUser = await findUserByQuery({ email });
    if (existingUser) {
      return res.status(409).json(apiError("An account with this email already exists"));
    }

    if (username) {
      const existingUsername = await findUserByQuery({ username });
      if (existingUsername) {
        return res.status(409).json(apiError("Username already taken"));
      }
    }

    const trimmedPhone = phone.trim();
    const existingPhone = await findUserByPhone(trimmedPhone);
    if (existingPhone) {
      return res.status(409).json(apiError("This phone number is already registered"));
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const id = `usr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const newUser = new User({
      id,
      name,
      email,
      username,
      phone: trimmedPhone,
      location: { district: district.trim() },
      displayId: await createUserDisplayId(role),
      role,
      passwordHash: hashedPassword,
    });
    await newUser.save();
    const createdUser = newUser.toObject ? newUser.toObject() : newUser;

    const token = jwt.sign({ id: createdUser.id, role: createdUser.role }, JWT_SECRET, {
      expiresIn: "7d",
    });

    const userObj = { ...createdUser };
    delete (userObj as { passwordHash?: string }).passwordHash;

    return res.status(201).json(created({ token, user: withDisplayId(userObj) }));
  } catch (error) {
    logger.error({ err: error }, "[Auth] Registration error");
    return res.status(500).json(apiError("Registration failed"));
  }
});

router.post("/auth/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json(
      apiError(
        parsed.error.issues.map((i) => i.message).join("; ") ||
          "Invalid payload",
      ),
    );
  }

  const { email, username, password } = parsed.data;

  try {
    const query = email ? { email: email.toLowerCase() } : { username };
    const user = await findUserByQuery(query);
    if (!user) {
      return res.status(401).json(apiError("Invalid credentials"));
    }

    if (!user.passwordHash) {
      return res.status(401).json(apiError("Invalid credentials"));
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json(apiError("Invalid credentials"));
    }

    if ((user as any).accountStatus === "suspended") {
      return res.status(403).json(
        apiError(
          "Your account has been suspended. Please contact the system administrator.",
          "ACCOUNT_SUSPENDED",
        ),
      );
    }
    if ((user as any).accountStatus === "inactive") {
      return res.status(403).json(
        apiError(
          "Your account is inactive. Please contact the system administrator.",
          "ACCOUNT_INACTIVE",
        ),
      );
    }

    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, {
      expiresIn: "7d",
    });

    const userObj = user.toObject ? user.toObject() : { ...user };
    delete (userObj as { passwordHash?: string }).passwordHash;

    return res.json(success({ token, user: withDisplayId(userObj) }));
  } catch (error) {
    logger.error({ err: error }, "[Auth] Login error");
    return res.status(500).json(apiError("Login failed"));
  }
});

router.post("/auth/logout", (_req, res) => {
  return res.json(success(null, "Logged out successfully"));
});

export default router;
