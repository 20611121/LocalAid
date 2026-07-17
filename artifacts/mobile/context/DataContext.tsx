import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import * as api from "@/lib/api";
import { Request, Campaign, Volunteer, Notification } from "@/lib/types";
import { useAuth } from "./AuthContext";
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
}

const DataContext = createContext<DataContextType | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user, connectivity } = useAuth();
  const [requests, setRequests] = useState<Request[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const refreshData = useCallback(async () => {
    if (!user) {
      setRequests([]);
      setCampaigns([]);
      setVolunteers([]);
      setNotifications([]);
      return;
    }

    // Skip fetching if we know we're offline (reduces unnecessary errors)
    if (connectivity === "offline") {
      return;
    }

    try {
      // CRITICAL PATH: Only requests needed for immediate dashboard render
      const reqs = await api.getRequests();
      setRequests(reqs);

      // BACKGROUND: Load everything else in parallel (don't block dashboard)
      Promise.all([
        api.getCampaigns(),
        api.getVolunteers(),
        api.getNotifications(),
      ])
        .then(([camps, vols, notifs]) => {
          setCampaigns(camps);
          setVolunteers(vols);
          setNotifications(notifs);
        })
        .catch(() => {}); // Silently handle background fetch failures
    } catch {
      // Silently handle - data will be empty, no error shown to user
    }
  }, [user, connectivity]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Poll notifications every 30 seconds for near-real-time updates
  useEffect(() => {
    if (!user || connectivity === "offline") return;
    const interval = setInterval(async () => {
      try {
        const notifs = await api.getNotifications();
        setNotifications(notifs);
      } catch {
        // silently ignore
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [user, connectivity]);

  const addRequest = useCallback(
    async (
      req: Omit<Request, "id" | "createdAt" | "updatedAt" | "timeline">,
    ) => {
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
              ? {
                  ...r,
                  ...(serverResponse.toObject
                    ? serverResponse.toObject()
                    : serverResponse),
                }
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
    } catch {
      // Silently handle - local state already updated
    }
  }, []);

  const markAllRead = useCallback(async () => {
    const prevNotifications = notifications;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      const unread = prevNotifications.filter((n) => !n.read);
      if (unread.length) {
        await Promise.all(
          unread.map((n) => api.updateNotification(n.id, { read: true })),
        );
      }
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
