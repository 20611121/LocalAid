function resolveApiBase() {
  // Vite env var (configured in .env or CI). The Vite dev server proxies
  // /api to the backend, so in development this falls through to
  // window.location.origin or localhost.
  const configuredBase = import.meta.env.VITE_API_BASE_URL?.trim();
  if (configuredBase) {
    return configuredBase.replace(/\/$/, "");
  }

  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/api`;
  }

  return "http://localhost:4000/api";
}

const API_BASE = resolveApiBase();



let authToken: string | null = null;
let authListeners: Array<(token: string | null) => void> = [];

export function onAuthChange(listener: (token: string | null) => void) {
  authListeners.push(listener);
  return () => {
    authListeners = authListeners.filter((l) => l !== listener);
  };
}

function notifyListeners(token: string | null) {
  authListeners.forEach((l) => l(token));
}

// Initialize from localStorage
try {
  authToken = localStorage.getItem("admin_token");
} catch {
  /* localStorage unavailable */
}

export function setToken(token: string | null) {
  authToken = token;
  try {
    if (token) localStorage.setItem("admin_token", token);
    else localStorage.removeItem("admin_token");
  } catch {
    /* localStorage unavailable */
  }
  notifyListeners(token);
}

export function getToken() {
  return authToken;
}

export function isAuthenticated(): boolean {
  return !!authToken;
}



export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {

  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (authToken) headers.set("Authorization", `Bearer ${authToken}`);

  const timeoutMs = Number(import.meta.env.VITE_API_TIMEOUT_MS || 10000);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });

    if (!res.ok) {
      // If 401 Unauthorized, clear token — but not for login endpoint
      if (res.status === 401 && !path.includes("/auth/")) {
        setToken(null);
      }
      const body = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(body.error || `Request failed: ${res.status}`);
    }

    const body = await res.json();
    // Unwrap { success, data } from backend response helpers
    if (body && typeof body === "object" && body.success === true && "data" in body) {
      if ("meta" in body) {
        return { data: body.data, meta: body.meta } as T;
      }
      return body.data as T;
    }
    return body as T;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(
        "The portal could not reach the LocalAid API. Please make sure the API server is running and try again.",
      );
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface User {
  id: string;
  displayId?: string;
  name: string;
  email: string;
  role: string;
  phone?: string;
  username?: string;
  location?: {
    address?: string;
    district?: string;
    lat?: number;
    lng?: number;
  };
  locationAddress?: string;
  locationDistrict?: string;
  isVerified?: boolean;
  accountStatus?: "active" | "inactive" | "suspended";
  suspendedBy?: string;
  suspendedAt?: string;
  suspensionReason?: string;
  completedTaskCount?: number;
  totalHoursContributed?: number;
  badges?: string[];
  createdAt?: string;
}

export interface AidRequest {
  id: string;
  citizenId: string;
  citizenName: string;
  title: string;
  description: string;
  category: string;
  status: string;
  address?: string;
  district?: string;
  urgency?: number;
  assignedVolunteerId?: string;
  assignedNgoId?: string;
  timeline?: Array<{ status: string; timestamp: string; note: string }>;
  createdAt?: string;
}

export interface DashboardData {
  totalCitizens?: number;
  totalVolunteers?: number;
  totalNgoAdmins?: number;
  totalSuperAdmins?: number;
  totalAdmins?: number;
  totalUsers?: number;
  totalRequests?: number;
  totalCampaigns?: number;
  pendingRequests?: number;
  resolvedRequests?: number;
  activeCampaigns?: number;
  completedCampaigns?: number;
  upcomingCampaigns?: number;
  cancelledCampaigns?: number;
  requestStatusCounts?: Record<string, number>;
  campaignStatusCounts?: Record<string, number>;
  userStatusCounts?: { active: number; inactive: number; suspended: number };
  recentRequests?: AidRequest[];
  recentNgoRequests?: AidRequest[];
  ngoCampaigns?: any[];
  ngoId?: string;
  ngoName?: string;
  totalNgoRequests?: number;
  totalNgoCampaigns?: number;
  totalVolunteersAvailable?: number;
  pendingNgoRequests?: number;
  resolvedNgoRequests?: number;
  myRequests?: number;
  myPending?: number;
  myResolved?: number;
  myRequestStatusCounts?: Record<string, number>;
  myRecentRequests?: AidRequest[];
  myCampaignCount?: number;
  myActiveCampaigns?: number;
  myCompletedCampaigns?: number;
  myRecentCampaigns?: any[];
  myActiveTasks?: number;
  myCompletedTasks?: number;
  myTaskStatusCounts?: Record<string, number>;
  myRecentTasks?: AidRequest[];
}

// Auth
export async function login(emailOrUsername: string, password: string) {
  const trimmed = emailOrUsername.trim();
  const isEmail = trimmed.includes("@");
  const body = isEmail
    ? { email: trimmed, password }
    : { username: trimmed, password };

  const data = await request<{ token: string; user: User }>("/auth/login", {
    method: "POST",
    body: JSON.stringify(body),
  });
  setToken(data.token);
  return data;
}

// Dashboard
export async function getDashboard(): Promise<DashboardData> {
  return request<DashboardData>("/dashboard/stats");
}

// Users
export async function getUsers(params?: {
  role?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{ data: User[]; meta?: any }> {
  const qs = new URLSearchParams();
  if (params?.role) qs.set("role", params.role);
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return request<{ data: User[]; meta: any }>(
    `/users${q ? `?${q}` : ""}`,
  );
}

export async function createUser(body: Partial<User> & { password?: string }) {
  return request<User>("/users", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function updateUser(id: string, body: Partial<User>) {
  return request<User>(`/users/${id}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function deleteUser(id: string): Promise<{ message: string }> {
  return request<{ message: string }>(`/users/${id}`, { method: "DELETE" });
}

// Requests
export async function getRequests(params?: {
  status?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return request<{ data: AidRequest[]; meta: any }>(
    `/requests${q ? `?${q}` : ""}`,
  );
}

export async function createRequest(body: Partial<AidRequest>) {
  return request<AidRequest>("/requests", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function updateRequest(id: string, body: Partial<AidRequest>) {
  return request<AidRequest>(`/requests/${id}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function deleteRequest(id: string) {
  return request<{ message: string }>(`/requests/${id}`, { method: "DELETE" });
}

export interface Campaign {
  id: string;
  ngoId: string;
  ngoName: string;
  title: string;
  description: string;
  tags: string[];
  eventDate: string;
  location: { address?: string; district?: string; lat?: number; lng?: number };
  maxVolunteers: number;
  registeredCount: number;
  participants?: Array<{
    userId: string;
    name: string;
    role: "citizen" | "volunteer";
    joinedAt: string;
    status?: string;
  }>;
  status: string;
  createdAt?: string;
}

export async function getCampaigns() {
  return request<{ data: Campaign[]; meta: any }>("/campaigns");
}

export async function createCampaign(body: Partial<Campaign>) {
  return request<Campaign>("/campaigns", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function updateCampaign(id: string, body: Partial<Campaign>) {
  return request<Campaign>(`/campaigns/${id}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function deleteCampaign(id: string) {
  return request<{ message: string }>(`/campaigns/${id}`, { method: "DELETE" });
}

export interface CampaignParticipant {
  campaignId: string;
  campaignTitle: string;
  campaignParticipantCount: number;
  userId: string;
  displayId: string;
  fullName: string;
  role: string;
  email: string;
  phone?: string;
  joinDate?: string;
  status: string;
}

export interface RequestEngagement {
  id: string;
  title: string;
  description?: string;
  category: string;
  status: string;
  priority?: number;
  createdAt?: string;
  citizen?: User | null;
  assignedVolunteer?: User | null;
  acceptedVolunteer?: User | null;
  volunteerStatus: string;
  acceptedAt?: string | null;
  completedAt?: string | null;
  volunteerHistory: Array<{
    volunteerName: string;
    action: string;
    status: string;
    timestamp?: string;
  }>;
}

export type TaskDashboardRequest = RequestEngagement;

export interface AdminUserProfile {
  user: User;
  stats: {
    totalCampaignsJoined: number;
    totalRequestsCreated: number;
    totalRequestsCompleted: number;
    leaderboardPoints: number;
    accountStatus: string;
  };
}

export function displayUserId(
  user?: Pick<User, "id" | "displayId" | "role"> | null,
) {
  if (!user) return "-";
  if (user.displayId) return user.displayId;
  const prefix =
    user.role === "citizen"
      ? "CIT"
      : user.role === "volunteer"
        ? "VOL"
        : user.role === "ngo"
          ? "ADM"
          : user.role === "superadmin"
            ? "SUP"
            : "USR";
  let hash = 0;
  for (const char of user.id || "")
    hash = (hash * 31 + char.charCodeAt(0)) % 10000;
  return `${prefix}-${String(hash || 1).padStart(4, "0")}`;
}

export async function getCampaignParticipants(params?: {
  search?: string;
  role?: string;
  campaignId?: string;
  sort?: "asc" | "desc";
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set("search", params.search);
  if (params?.role) qs.set("role", params.role);
  if (params?.campaignId) qs.set("campaignId", params.campaignId);
  if (params?.sort) qs.set("sort", params.sort);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return request<{
    data: CampaignParticipant[];
    meta: any;
    campaigns: Array<{ id: string; title: string; totalParticipants: number }>;
  }>(`/admin/campaign-participants${q ? `?${q}` : ""}`);
}

export async function getRequestEngagement(params?: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set("search", params.search);
  if (params?.status) qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return request<{ data: RequestEngagement[]; meta: any }>(
    `/admin/request-engagement${q ? `?${q}` : ""}`,
  );
}

export async function getTaskDashboard(params?: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  return getRequestEngagement(params);
}

export interface TaskStats {
  total: number;
  pending: number;
  inProgress: number;
  assigned: number;
  completed: number;
  overdue: number;
}

export async function getTaskStats(): Promise<TaskStats> {
  return request<TaskStats>("/admin/tasks/stats");
}

export async function getAdminUserProfile(id: string) {
  return request<AdminUserProfile>(`/admin/users/${id}/profile`);
}

// Analytics endpoints (from MongoDB)
export async function getRegistrationTrend(): Promise<
  Array<{ month: string; citizens: number; volunteers: number }>
> {
  return request("/admin/analytics/registration-trend");
}

export async function getPriorityBreakdown(): Promise<
  Array<{ name: string; count: number; completed: number }>
> {
  return request("/admin/analytics/priority-breakdown");
}

export async function getResolutionTimeline(): Promise<
  Array<{ day: string; submitted: number; resolved: number }>
> {
  return request("/admin/analytics/resolution-timeline");
}

export async function getDistrictCoverage(): Promise<
  Array<{ district: string; campaigns: number; volunteers: number }>
> {
  return request("/admin/analytics/district-coverage");
}

// User status management (superadmin only)
export async function updateUserStatus(
  id: string,
  accountStatus: "active" | "inactive" | "suspended",
  reason?: string,
): Promise<User> {
  return request<User>(`/users/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ accountStatus, reason }),
  });
}

// Assignment functions
export async function assignTask(taskId: string, volunteerId: string) {
  return request("/assign-task", {
    method: "POST",
    body: JSON.stringify({ taskId, volunteerId }),
  });
}

export async function assignCampaign(
  campaignId: string,
  userId: string,
  role: "citizen" | "volunteer",
) {
  return request("/assign-campaign", {
    method: "POST",
    body: JSON.stringify({ campaignId, userId, role }),
  });
}

// Campaigns with status filter
export async function getCampaignsFiltered(params?: {
  status?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return request<{ data: Campaign[]; meta: any }>(
    `/campaigns${q ? `?${q}` : ""}`,
  );
}

// Requests with category filter
export async function getRequestsFiltered(params?: {
  status?: string;
  category?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.category) qs.set("category", params.category);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return request<{ data: AidRequest[]; meta: any }>(
    `/requests${q ? `?${q}` : ""}`,
  );
}

// Get all users with filters
export async function getUsersFiltered(params?: {
  role?: string;
  accountStatus?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.role) qs.set("role", params.role);
  if (params?.accountStatus) qs.set("accountStatus", params.accountStatus);
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return request<{ data: User[]; meta: any }>(
    `/users${q ? `?${q}` : ""}`,
  );
}

// Impact Reports
export interface ImpactReport {
  period: { start: string; end: string };
  summary: {
    totalRequests: number;
    resolvedRequests: number;
    resolutionRate: number;
    averageResolutionTime: string;
    totalVolunteers: number;
    activeVolunteers: number;
    totalCampaigns: number;
    completedCampaigns: number;
  };
  topCategories: Array<{ category: string; count: number; percentage: number }>;
  districtBreakdown: Array<{ district: string; requests: number; resolved: number }>;
  volunteerPerformance: Array<{ name: string; tasksCompleted: number; rating: number }>;
}

export async function generateImpactReport(params: {
  startDate: string;
  endDate: string;
}): Promise<ImpactReport> {
  const qs = new URLSearchParams();
  qs.set("startDate", params.startDate);
  qs.set("endDate", params.endDate);
  return request<ImpactReport>(`/reports/impact?${qs.toString()}`);
}

// Task Auto-Routing
export interface AutoRouteResult {
  taskId: string;
  taskCategory: string;
  taskPriority: number;
  taskDistrict: string;
  recommendedAction: "assign" | "escalate" | "defer";
  recommendations: Array<{
    volunteerId: string;
    name: string;
    email: string;
    district: string;
    score: number;
    experienceMatch: boolean;
    sameDistrict: boolean;
    activeAssignments: number;
  }>;
  message: string;
}

export async function autoRouteTask(taskId: string): Promise<AutoRouteResult> {
  return request<AutoRouteResult>("/tasks/auto-route", {
    method: "POST",
    body: JSON.stringify({ taskId }),
  });
}

// Chat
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
  const result = await request<ChatMessage[]>(`/chat/${taskId}/messages`);
  return result || [];
}

export async function sendChatMessage(
  taskId: string,
  msg: { senderId: string; senderName: string; senderRole: string; content: string },
): Promise<ChatMessage> {
  return request<ChatMessage>(`/chat/${taskId}/messages`, {
    method: "POST",
    body: JSON.stringify(msg),
  });
}

export async function getChatThreads(userId: string): Promise<ChatThread[]> {
  const result = await request<ChatThread[]>(`/chat/threads?userId=${encodeURIComponent(userId)}`);
  return result || [];
}
