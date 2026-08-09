import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import * as api from "@/lib/api";
import { onRealtimeEvent } from "@/lib/realtime";
import { Request, Campaign, Volunteer, Notification } from "@/lib/types";
import { useAuth } from "./AuthContext";
import { onWsUpdate } from "./NotificationContext";
export type { Request, Campaign, Volunteer, Notification } from "@/lib/types";
export type {
  RequestCategory,
  RequestStatus,
  CampaignStatus,
} from "@/lib/types";

interface DataContextType {
  requests: Request[];
  campaigns: Campaign[];
  volunteers: Volunteer[];
  notifications: Notification[];
  refreshData: () => Promise<void>;
  addRequest: (
    req: Omit<Request, "id" | "createdAt" | "updatedAt" | "timeline">,
  ) => Promise<void>;
  updateRequest: (id: string, updates: Partial<Request>) => Promise<void>;
  addCampaign: (camp: Omit<Campaign, "id" | "createdAt">) => Promise<void>;
  joinCampaign: (id: string) => Promise<Campaign>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
}

const DataContext = createContext<DataContextType | null>(null);

function deduplicate<T extends { id: string }>(items: T[]): T[] {
  const seen = new Map<string, T>();
  for (const item of items) {
    seen.set(item.id, item);
  }
  return Array.from(seen.values());
}

function safeMerge<T extends { id: string }>(incoming: unknown, prev: T[]): T[] {
  try {
    const items = Array.isArray(incoming) ? (incoming as T[]) : [];
    return deduplicate([...items, ...prev]);
  } catch {
    return prev;
  }
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [requests, setRequests] = useState<Request[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const lastRefreshRef = useRef(0);
  const REFRESH_THROTTLE = 2000;

  const refreshData = useCallback(async () => {
    if (!user) {
      setRequests([]);
      setCampaigns([]);
      setVolunteers([]);
      setNotifications([]);
      // Reset throttle so the next login always triggers a fresh fetch.
      lastRefreshRef.current = 0;
      return;
    }

    const now = Date.now();
    if (now - lastRefreshRef.current < REFRESH_THROTTLE) return;
    lastRefreshRef.current = now;

    try {
      const reqs = await api.getRequests();
      setRequests((prev) => safeMerge(reqs, prev));
    } catch {}

    try {
      const [camps, vols, notifs] = await Promise.all([
        api.getCampaigns(),
        api.getVolunteers(),
        api.getNotifications(),
      ]);
      setCampaigns((prev) => safeMerge(camps, prev));
      setVolunteers((prev) => safeMerge(vols, prev));
      setNotifications((prev) => safeMerge(notifs, prev));
    } catch {}
  }, [user]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Real-time WebSocket entity-level updates
  useEffect(() => {
    if (!user) return;

    const unsubRealtime = onRealtimeEvent((entity, action, data) => {
      if (!data?.id) return;

      if (entity === "request") {
        if (action === "deleted") {
          setRequests((prev) => prev.filter((r) => r.id !== data.id));
        } else {
          setRequests((prev) => {
            const exists = prev.some((r) => r.id === data.id);
            if (exists) {
              return prev.map((r) => r.id === data.id ? { ...r, ...data } : r);
            }
            return [data, ...prev];
          });
        }
        return;
      }

      if (entity === "campaign") {
        if (action === "deleted") {
          setCampaigns((prev) => prev.filter((c) => c.id !== data.id));
        } else {
          setCampaigns((prev) => {
            const exists = prev.some((c) => c.id === data.id);
            if (exists) {
              return prev.map((c) => c.id === data.id ? { ...c, ...data } : c);
            }
            return [data, ...prev];
          });
        }
        return;
      }

      if (entity === "user") {
        refreshData();
        return;
      }

      if (entity === "notification") {
        setNotifications((prev) => {
          const exists = prev.some((n) => n.id === data.id);
          if (exists) {
            return prev.map((n) => n.id === data.id ? { ...n, ...data } : n);
          }
          return [data, ...prev];
        });
        return;
      }

      refreshData();
    });

    return unsubRealtime;
  }, [user, refreshData]);

  // Listen for WS update events
  useEffect(() => {
    if (!user) return;
    const unsub = onWsUpdate(() => refreshData());
    return unsub;
  }, [user, refreshData]);

  // Poll notifications every 30 seconds
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(async () => {
      try {
        const notifs = await api.getNotifications();
        setNotifications((prev) => safeMerge(notifs, prev));
      } catch {}
    }, 30000);
    return () => clearInterval(interval);
  }, [user]);

  const addRequest = useCallback(
    async (req: Omit<Request, "id" | "createdAt" | "updatedAt" | "timeline">) => {
      const now = new Date().toISOString();
      const tempId = `local_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const newReq: any = {
        ...req,
        id: tempId,
        createdAt: now,
        updatedAt: now,
        timeline: [
          { status: "submitted", timestamp: now, note: "Request submitted" },
        ],
        status: "submitted",
      };

      setRequests((prev) => [newReq, ...prev]);

      try {
        const created = await api.createRequest(newReq);
        setRequests((prev) => prev.map((r) => (r.id === tempId ? created : r)));
        refreshData();
      } catch {
        setRequests((prev) => prev.filter((r) => r.id !== tempId));
        throw new Error("Could not create request. Please check your connection.");
      }
    },
    [refreshData],
  );

  const updateRequest = useCallback(
    async (id: string, updates: Partial<Request>) => {
      const now = new Date().toISOString();
      const prevRequests = requests;
      setRequests((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, ...updates, updatedAt: now } : r,
        ),
      );
      try {
        const serverResponse = await api.updateRequest(id, {
          ...updates,
          updatedAt: now,
        });
        setRequests((prev) =>
          prev.map((r) =>
            r.id === id
              ? { ...r, ...(serverResponse.toObject ? serverResponse.toObject() : serverResponse) }
              : r,
          ),
        );
        refreshData();
      } catch {
        setRequests(prevRequests);
        throw new Error("Could not update request. Please check your connection.");
      }
    },
    [requests, refreshData],
  );

  const addCampaign = useCallback(
    async (camp: Omit<Campaign, "id" | "createdAt">) => {
      try {
        const persisted = await api.createCampaign(camp);
        setCampaigns((prev) => [persisted, ...prev]);
        refreshData();
      } catch {
        throw new Error("Could not create campaign. Please check your connection.");
      }
    },
    [refreshData],
  );

  const joinCampaign = useCallback(
    async (id: string) => {
      const updated = await api.joinCampaign(id);
      setCampaigns((prev) =>
        prev.map((camp) => (camp.id === id ? updated : camp)),
      );
      refreshData();
      return updated as Campaign;
    },
    [refreshData],
  );

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
    try {
      await api.updateNotification(id, { read: true });
    } catch {}
  }, []);

  const markAllRead = useCallback(async () => {
    const prevNotifications = notifications;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await api.markAllNotificationsRead();
    } catch {
      setNotifications(prevNotifications);
    }
  }, [notifications]);

  const deleteNotification = useCallback(async (id: string) => {
    const prevNotifications = notifications;
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    try {
      await api.deleteNotification(id);
    } catch {
      setNotifications(prevNotifications);
    }
  }, [notifications]);

  return (
    <DataContext.Provider
      value={{
        requests,
        campaigns,
        volunteers,
        notifications,
        refreshData,
        addRequest,
        updateRequest,
        addCampaign,
        joinCampaign,
        markNotificationRead,
        markAllRead,
        deleteNotification,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used inside DataProvider");
  return ctx;
}
