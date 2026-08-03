import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { User } from "@workspace/mongodb";

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized: Missing token" });
    }

    const token = authHeader.split(" ")[1];

    try {
      const jwtSecret = process.env.JWT_SECRET;
      if (!jwtSecret) {
        console.error("[Auth] JWT_SECRET environment variable is not set!");
        return res.status(500).json({ error: "Server configuration error" });
      }
      const decoded = jwt.verify(
        token,
        jwtSecret,
      ) as { id: string; role: string };

      const user = await User.findOne({ id: decoded.id });
      if (!user) {
        return res.status(401).json({ error: "Unauthorized: User not found" });
      }
      if ((user as any).accountStatus === "suspended") {
        return res.status(403).json({
          error: "Your account has been suspended.",
          code: "ACCOUNT_SUSPENDED",
        });
      }
      if ((user as any).accountStatus === "inactive") {
        return res.status(403).json({
          error: "Your account is inactive.",
          code: "ACCOUNT_INACTIVE",
        });
      }
      // @ts-ignore
      req.user = user;
      return next();
    } catch (jwtError) {
      return res.status(401).json({ error: "Unauthorized: Invalid token" });
    }
  } catch (error) {
    console.error("[Auth] Unexpected error:", error);
    return res.status(401).json({ error: "Unauthorized: Server error" });
  }
};
