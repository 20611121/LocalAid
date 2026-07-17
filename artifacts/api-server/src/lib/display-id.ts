import { User } from "@workspace/mongodb";

const ROLE_PREFIX: Record<string, string> = {
  citizen: "CIT",
  volunteer: "VOL",
  ngo: "ADM",
  superadmin: "SUP",
};

function fallbackNumericId(id: string) {
  let hash = 0;
  for (const char of id) {
    hash = (hash * 31 + char.charCodeAt(0)) % 10000;
  }
  return String(hash || 1).padStart(4, "0");
}

export function formatUserDisplayId(user: {
  id?: string;
  role?: string;
  displayId?: string;
}) {
  if (user.displayId) return user.displayId;
  const prefix = ROLE_PREFIX[user.role || ""] || "USR";
  return `${prefix}-${fallbackNumericId(user.id || "")}`;
}

export async function createUserDisplayId(role: string) {
  const prefix = ROLE_PREFIX[role] || "USR";
  let count = 0;
  try {
    count = await User.countDocuments({
      role,
      displayId: { $regex: `^${prefix}-` },
    });
  } catch (error) {
    console.warn(`[DisplayId] Failed to count documents for role ${role}:`, error);
  }

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = `${prefix}-${String(count + attempt + 1).padStart(4, "0")}`;
    try {
      const existing = await User.exists({ displayId: candidate });
      if (!existing) return candidate;
    } catch (error) {
      console.warn(`[DisplayId] Failed to check exists for candidate ${candidate}:`, error);
      break;
    }
  }
  return `${prefix}-${Date.now().toString().slice(-4)}`;
}

export function withDisplayId<
  T extends { id?: string; role?: string; displayId?: string },
>(user: T) {
  return { ...user, displayId: formatUserDisplayId(user) };
}
