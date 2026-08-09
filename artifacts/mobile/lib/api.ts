import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

// ============================================
// API URL RESOLUTION
// ============================================

const DEV_PORT = 4000;

function resolveApiUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim()?.replace(/\/$/, "");
  if (envUrl) return envUrl;

  try {
    const expoConstants = require("expo-constants");
    const c = expoConstants.default || expoConstants;
    const hostUri: string | undefined =
      c.expoConfig?.hostUri ||
      c.debuggerHost ||
      c.manifest?.hostUri ||
      c.linkingUri;
    if (hostUri) {
      const host = hostUri.split(":")[0];
      if (host && host !== "localhost" && host !== "127.0.0.1") {
        return `http://${host}:${DEV_PORT}/api`;
      }
    }
  } catch {}

  if (Platform.OS === "android") {
    return `http://10.0.2.2:${DEV_PORT}/api`;
  }
  if (Platform.OS === "ios") {
    return `http://localhost:${DEV_PORT}/api`;
  }

  return `http://localhost:${DEV_PORT}/api`;
}

const API_URL = resolveApiUrl();

export function getApiBaseUrl(): string {
  return API_URL;
}

// ============================================
// CONFIGURATION
// ============================================

const REQUEST_TIMEOUT = 8000;
const AUTH_TIMEOUT = 8000;
const HEALTH_TIMEOUT = 4000;
const RETRY_DELAY_MS = 500;

// ============================================
// API RESPONSE UNWRAPPER
// ============================================

function parseApiResponse<T = any>(body: any): T {
  if (body && typeof body === "object" && body.success === true && "data" in body) {
    if ("meta" in body) {
      return { data: body.data, meta: body.meta } as T;
    }
    return body.data as T;
  }
  return body as T;
}

function unwrapList<T = any>(json: any): T[] {
  if (Array.isArray(json)) return json as T[];
  if (json && typeof json === "object" && Array.isArray(json.data)) {
    return json.data as T[];
  }
  return [];
}

// ============================================
// FETCH WITH TIMEOUT + RETRY
// ============================================

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeout = REQUEST_TIMEOUT,
  retryAttempt = 0,
  maxRetries = 1,
): Promise<Response> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timeoutId);
      return response;
    } catch (error: any) {
      clearTimeout(timeoutId);
      throw error;
    }
  } catch (error: any) {
    const isTimeout = error.message?.includes("timed out") || error.name === "AbortError";

    if (isTimeout && retryAttempt < maxRetries) {
      await new Promise((r) =>
        setTimeout(r, RETRY_DELAY_MS * Math.pow(2, retryAttempt)),
      );
      return fetchWithTimeout(url, options, timeout, retryAttempt + 1, maxRetries);
    }

    throw error;
  }
}

// ============================================
// AUTH TOKEN MANAGEMENT
// ============================================

let cachedAuthToken: string | null = null;

export function setAuthTokenSync(token: string | null) {
  cachedAuthToken = token;
}

export function getAuthTokenSync(): string | null {
  return cachedAuthToken;
}

async function getHeaders(): Promise<Record<string, string>> {
  const token = cachedAuthToken || (await AsyncStorage.getItem("auth_token"));
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// ============================================
// HEALTH CHECK
// ============================================

export async function checkApiHealth(): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(`${API_URL}/healthz`, {}, HEALTH_TIMEOUT, 0, 0);
    return res.ok;
  } catch {
    return false;
  }
}

// ============================================
// AUTH API
// ============================================

export async function login(payload: {
  email: string;
  password: string;
}): Promise<any> {
  const res = await fetchWithTimeout(
    `${API_URL}/auth/login`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    AUTH_TIMEOUT,
    0,
    0,
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Login failed");
  }

  const result = parseApiResponse(await res.json());

  if (result.token) {
    cachedAuthToken = result.token;
    await AsyncStorage.setItem("auth_token", result.token).catch(() => {});
  }

  return result;
}

export async function register(payload: {
  email: string;
  password: string;
  name: string;
  role: string;
  phone: string;
  district: string;
}): Promise<any> {
  const res = await fetchWithTimeout(
    `${API_URL}/auth/register`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    AUTH_TIMEOUT,
    0,
    0,
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Registration failed");
  }

  const result = parseApiResponse(await res.json());
  if (result.token) {
    cachedAuthToken = result.token;
    await AsyncStorage.setItem("auth_token", result.token).catch(() => {});
  }
  return result;
}

// ============================================
// DATA FETCHING
// ============================================

export async function getRequests(): Promise<any[]> {
  const res = await fetchWithTimeout(`${API_URL}/requests?limit=500`, {
    headers: await getHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch requests");
  const json = parseApiResponse(await res.json());
  return unwrapList(json);
}

export async function getCampaigns(): Promise<any[]> {
  const res = await fetchWithTimeout(`${API_URL}/campaigns`, {
    headers: await getHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch campaigns");
  const json = parseApiResponse(await res.json());
  return unwrapList(json);
}

export async function getJoinedCampaigns(): Promise<any[]> {
  const res = await fetchWithTimeout(`${API_URL}/campaigns/joined`, {
    headers: await getHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch joined campaigns");
  const json = parseApiResponse(await res.json());
  return unwrapList(json);
}

export async function getCampaignParticipants(id: string): Promise<any[]> {
  const res = await fetchWithTimeout(
    `${API_URL}/campaigns/${id}/participants`,
    { headers: await getHeaders() },
  );
  if (!res.ok) throw new Error("Failed to fetch participants");
  const json = parseApiResponse(await res.json());
  return unwrapList(json);
}

export async function getVolunteers(): Promise<any[]> {
  const res = await fetchWithTimeout(`${API_URL}/volunteers`, {
    headers: await getHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch volunteers");
  const json = parseApiResponse(await res.json());
  return unwrapList(json);
}

export async function getNotifications(): Promise<any[]> {
  const res = await fetchWithTimeout(`${API_URL}/notifications`, {
    headers: await getHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch notifications");
  const json = parseApiResponse(await res.json());
  return unwrapList(json);
}

// ============================================
// MUTATIONS
// ============================================

export async function createRequest(payload: unknown): Promise<any> {
  const res = await fetchWithTimeout(`${API_URL}/requests`, {
    method: "POST",
    headers: await getHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorText = await res.text().catch(() => "Unknown error");
    throw new Error(`Failed to create request: ${res.status} - ${errorText}`);
  }
  return parseApiResponse(await res.json());
}

export async function updateRequest(id: string, payload: unknown): Promise<any> {
  const res = await fetchWithTimeout(`${API_URL}/requests/${id}`, {
    method: "PUT",
    headers: await getHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || "Failed to update request");
  }
  return parseApiResponse(await res.json());
}

export async function createCampaign(payload: unknown): Promise<any> {
  const res = await fetchWithTimeout(`${API_URL}/campaigns`, {
    method: "POST",
    headers: await getHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || "Failed to create campaign");
  }
  return parseApiResponse(await res.json());
}

export async function joinCampaign(id: string): Promise<any> {
  const res = await fetchWithTimeout(`${API_URL}/campaigns/${id}/join`, {
    method: "POST",
    headers: await getHeaders(),
  });
  const data = parseApiResponse(await res.json().catch(() => ({})));
  if (!res.ok) {
    throw new Error(data.error || "Failed to join campaign");
  }
  return data;
}

export async function updateNotification(id: string, payload: unknown): Promise<any> {
  const res = await fetchWithTimeout(`${API_URL}/notifications/${id}`, {
    method: "PUT",
    headers: await getHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || "Failed to update notification");
  }
  return parseApiResponse(await res.json());
}

export async function markAllNotificationsRead(): Promise<void> {
  const res = await fetchWithTimeout(`${API_URL}/notifications/mark-all-read`, {
    method: "PATCH",
    headers: await getHeaders(),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || "Failed to mark all read");
  }
}

export async function deleteNotification(id: string): Promise<void> {
  const res = await fetchWithTimeout(`${API_URL}/notifications/${id}`, {
    method: "DELETE",
    headers: await getHeaders(),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || "Failed to delete notification");
  }
}

export async function put(endpoint: string, data: unknown): Promise<any> {
  const res = await fetchWithTimeout(`${API_URL}${endpoint}`, {
    method: "PUT",
    headers: await getHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Request failed");
  return parseApiResponse(await res.json());
}

export async function post(endpoint: string, data: unknown): Promise<any> {
  const res = await fetchWithTimeout(`${API_URL}${endpoint}`, {
    method: "POST",
    headers: await getHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Request failed");
  return parseApiResponse(await res.json());
}

export async function uploadAvatar(uri: string): Promise<string | null> {
  try {
    const token = cachedAuthToken || (await AsyncStorage.getItem("auth_token"));
    const formData = new FormData();
    const filename = uri.split("/").pop() ?? "avatar.jpg";
    const ext = filename.split(".").pop() ?? "jpg";

    if (Platform.OS === "web") {
      const response = await fetch(uri);
      const blob = await response.blob();
      formData.append("avatar", blob, filename);
    } else {
      formData.append("avatar", {
        uri,
        name: filename,
        type: `image/${ext === "jpg" ? "jpeg" : ext}`,
      } as any);
    }

    const res = await fetchWithTimeout(`${API_URL}/users/avatar`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = parseApiResponse(await res.json());
    if (!data.avatarUrl) return null;
    const baseUrl = API_URL.replace("/api", "");
    return `${baseUrl}${data.avatarUrl}`;
  } catch {
    return null;
  }
}

export async function logout(): Promise<void> {
  try {
    await fetchWithTimeout(`${API_URL}/auth/logout`, {
      method: "POST",
      headers: await getHeaders(),
    }).catch(() => {});
  } finally {
    cachedAuthToken = null;
    await AsyncStorage.removeItem("auth_token").catch(() => {});
  }
}

// ============================================
// VOLUNTEER IMPACT
// ============================================

export async function getVolunteerImpactCategories(volunteerId: string): Promise<any[]> {
  try {
    const res = await fetchWithTimeout(
      `${API_URL}/volunteers/${volunteerId}/impact/categories`,
      { headers: await getHeaders() },
    );
    if (!res.ok) throw new Error("Failed to fetch category stats");
    return parseApiResponse(await res.json()) || [];
  } catch {
    return [];
  }
}

export async function getVolunteerImpactMonthly(volunteerId: string): Promise<any[]> {
  try {
    const res = await fetchWithTimeout(
      `${API_URL}/volunteers/${volunteerId}/impact/monthly`,
      { headers: await getHeaders() },
    );
    if (!res.ok) throw new Error("Failed to fetch monthly stats");
    return parseApiResponse(await res.json()) || [];
  } catch {
    return [];
  }
}

// ============================================
// CHAT
// ============================================

export interface ChatMessage {
  id: string;
  taskId: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  content: string;
  timestamp: string;
  read: boolean;
}

export interface ChatThread {
  taskId: string;
  lastMessage: ChatMessage;
  unreadCount: number;
  participants: Array<{ id: string; name: string; role: string }>;
}

export async function getChatMessages(taskId: string): Promise<ChatMessage[]> {
  const res = await fetchWithTimeout(`${API_URL}/chat/${taskId}/messages`, {
    headers: await getHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch chat messages");
  const json = parseApiResponse(await res.json());
  return unwrapList(json);
}

export async function sendChatMessage(
  taskId: string,
  msg: { senderId: string; senderName: string; senderRole: string; content: string },
): Promise<ChatMessage | null> {
  try {
    const res = await fetchWithTimeout(`${API_URL}/chat/${taskId}/messages`, {
      method: "POST",
      headers: await getHeaders(),
      body: JSON.stringify(msg),
    });
    if (!res.ok) throw new Error("Failed to send chat message");
    return parseApiResponse(await res.json());
  } catch {
    return null;
  }
}

export async function getChatThreads(userId: string): Promise<ChatThread[]> {
  const res = await fetchWithTimeout(
    `${API_URL}/chat/threads?userId=${encodeURIComponent(userId)}`,
    { headers: await getHeaders() },
  );
  if (!res.ok) throw new Error("Failed to fetch chat threads");
  const json = parseApiResponse(await res.json());
  return unwrapList(json);
}

// ============================================
// PUSH NOTIFICATION TOKEN
// ============================================

export async function registerPushToken(userId: string, pushToken: string): Promise<void> {
  const res = await fetchWithTimeout(
    `${API_URL}/notifications/register-push`,
    {
      method: "POST",
      headers: await getHeaders(),
      body: JSON.stringify({ userId, pushToken }),
    },
    REQUEST_TIMEOUT,
    0,
    0,
  );
  if (!res.ok) {
    throw new Error("Failed to register push token");
  }
}
