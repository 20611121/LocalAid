import type { Request, Response, NextFunction } from "express";
import { Campaign } from "@workspace/mongodb";

interface AuthUser {
  id: string;
  role: string;
  name?: string;
  [key: string]: unknown;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const authorize = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    if (roles.length === 0 || roles.includes(user.role as string)) {
      return next();
    }

    return res
      .status(403)
      .json({ error: "Forbidden: insufficient permissions" });
  };
};

export const authorizeSuperAdmin = () => authorize("superadmin");

export const authorizeAdmin = () => authorize("admin", "superadmin");

export const authorizeNgoAdmin = () => authorize("ngo", "admin", "superadmin");

export const authorizeOwnNgo = () => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    if (user.role === "superadmin" || user.role === "admin") return next();

    if (user.role === "ngo") {
      const campaignId = req.params.id;
      if (campaignId) {
        const campaign = await Campaign.findOne({ id: campaignId });
        if (!campaign)
          return res.status(404).json({ error: "Campaign not found" });
        if (campaign.ngoId !== user.id) {
          return res
            .status(403)
            .json({ error: "Forbidden: not your NGO's campaign" });
        }
      }
      return next();
    }

    return res.status(403).json({ error: "Forbidden" });
  };
};
