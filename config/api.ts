const DEV_PORT = 4000;

function resolveApiBase(): string {
  // 1. Environment variable (highest priority)
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL || process.env.VITE_API_BASE_URL;
  if (envUrl) return envUrl.replace(/\/$/, "");

  // 2. For browser environments, use window location
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/api`;
  }

  // 3. Default for development
  return `http://localhost:${DEV_PORT}/api`;
}

export const API_BASE = resolveApiBase();
export const API_PORT = DEV_PORT;
