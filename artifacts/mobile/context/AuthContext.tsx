import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import * as api from "@/lib/api";
import { sessionManager } from "@/lib/session";

export type UserRole = "citizen" | "volunteer" | "ngo" | "admin" | "superadmin";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  phone?: string;
  location?: { lat: number; lng: number; address: string; district: string };
  isVerified: boolean;
  createdAt: string;
  notificationPrefs: {
    statusUpdates: boolean;
    newAssignments: boolean;
    campaigns: boolean;
    digest: boolean;
  };
  privacy?: {
    showActivity: boolean;
    dataSharing: boolean;
    locationVisible: boolean;
  };
  skills?: string[];
  serviceRadiusKm?: number;
  isVerifiedByNGO?: boolean;
  completedTaskCount?: number;
  totalHoursContributed?: number;
  rating?: number;
  badges?: string[];
}

export type ConnectivityStatus = "online" | "offline" | "connecting";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  connectivity: ConnectivityStatus;
  login: (email: string, password: string) => Promise<void>;
  register: (
    name: string,
    email: string,
    password: string,
    role: UserRole,
    phone?: string,
    district?: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (updates: Partial<User>) => Promise<void>;
  changePassword: (currentPw: string, newPw: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | null>(null);

const DEFAULT_PRIVACY = {
  showActivity: true,
  dataSharing: false,
  locationVisible: true,
};

const MOBILE_ALLOWED_ROLES: UserRole[] = ["citizen", "volunteer", "ngo"];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [connectivity, setConnectivity] = useState<ConnectivityStatus>("connecting");
  const recoveryTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ============================================
  // SESSION RESTORE ON MOUNT
  // ============================================

  useEffect(() => {
    const initSession = async () => {
      try {
        // Try to restore full session first (has complete profile)
        const fullSession = await sessionManager.getFullSession();
        if (fullSession?.user && fullSession?.token) {
          const u = fullSession.user as User;
          setUser(u);
          api.setAuthTokenSync(fullSession.token);
          setConnectivity("online");

          // Validate token in background (don't block UI)
          validateTokenInBackground(fullSession.token);
          return;
        }

        // Fallback to basic session cache
        const [cachedUser, token] = await Promise.all([
          sessionManager.getUser(),
          sessionManager.getToken(),
        ]);

        if (cachedUser && token) {
          setUser(cachedUser);
          api.setAuthTokenSync(token);
          setConnectivity("online");

          // Validate in background
          validateTokenInBackground(token);
          return;
        }
      } catch (error) {
        // Session restore failed — will proceed without session
      } finally {
        setIsLoading(false);
      }
    };

    initSession();
  }, []);

  // ============================================
  // NETWORK STATUS MONITORING
  // ============================================

  useEffect(() => {
    const unsubscribe = api.onNetworkChange((online) => {
      setConnectivity(online ? "online" : "offline");
    });

    // Check initial health
    api.checkApiHealth().then((healthy) => {
      setConnectivity(healthy ? "online" : "offline");
    });

    return unsubscribe;
  }, []);

  // ============================================
  // AUTO-RECOVERY: when API comes back online
  // ============================================

  useEffect(() => {
    // Start polling for API recovery when offline
    if (connectivity === "offline" && user) {
      recoveryTimerRef.current = setInterval(() => {
        api.backgroundHealthCheck();
      }, 10000); // Check every 10 seconds
    }

    return () => {
      if (recoveryTimerRef.current) {
        clearInterval(recoveryTimerRef.current);
        recoveryTimerRef.current = null;
      }
    };
  }, [connectivity, user]);

  // When connectivity transitions from offline to online, sync data
  const wasOfflineRef = useRef(false);
  useEffect(() => {
    if (connectivity === "online" && wasOfflineRef.current && user) {
      // API just came back - silently validate token and sync
      api.backgroundHealthCheck();
    }
    wasOfflineRef.current = connectivity === "offline";
  }, [connectivity, user]);

  // ============================================
  // TOKEN VALIDATION (background, non-blocking)
  // ============================================

  async function validateTokenInBackground(token: string) {
    try {
      const healthy = await api.checkApiHealth();
      if (healthy) {
        setConnectivity("online");
      }
    } catch {
      // Don't log out - keep cached session
      setConnectivity("offline");
    } finally {
      setIsLoading(false);
    }
  }

  // ============================================
  // LOGIN
  // ============================================

  const login = useCallback(async (email: string, password: string) => {
    const normalized = email.toLowerCase();
    setConnectivity("connecting");

    try {
      const response = await api.login({ email: normalized, password });

      const profile = response.user;
      if (!MOBILE_ALLOWED_ROLES.includes(profile.role)) {
        throw new Error(
          "Mobile app is for citizens, volunteers, and NGOs only. Please use the web admin portal.",
        );
      }
      if (!profile.privacy) profile.privacy = DEFAULT_PRIVACY;

      // INSTANT: Set user immediately (triggers navigation + data fetch)
      setUser(profile);
      setConnectivity("online");

      // BACKGROUND: Persist token + user to secure storage
      Promise.all([
        sessionManager.setToken(response.token),
        sessionManager.setUser(profile),
        sessionManager.setFullSession(profile, response.token),
      ]).catch(() => {});
    } catch (error: any) {
      setConnectivity(api.isOnline() ? "online" : "offline");

      // Map errors to user-friendly messages
      if (error instanceof api.OfflineError) {
        throw new Error("working_offline");
      }

      const msg = error.message || "";
      if (msg === "Invalid credentials") {
        throw new Error("Invalid email or password. Please try again.");
      }
      if (msg.includes("timed out")) {
        throw new Error("Connection is slow. Please check your network and try again.");
      }
      if (msg.includes("Mobile app is for")) {
        throw new Error(msg);
      }

      // Never show raw technical errors to users
      throw new Error("Could not connect to the server. Please check your connection.");
    }
  }, []);

  // ============================================
  // REGISTER
  // ============================================

  const register = useCallback(
    async (name: string, email: string, password: string, role: UserRole, phone?: string, district?: string) => {
      const normalized = email.toLowerCase();
      setConnectivity("connecting");

      try {
        const response = await api.register({
          name,
          email: normalized,
          password,
          role,
          phone: phone || "",
          district: district || "",
        });

        const profile = response.user;
        if (!profile.privacy) profile.privacy = DEFAULT_PRIVACY;

        setUser(profile);
        setConnectivity("online");

        Promise.all([
          sessionManager.setToken(response.token),
          sessionManager.setUser(profile),
          sessionManager.setFullSession(profile, response.token),
        ]).catch(() => {});
      } catch (error: any) {
        setConnectivity(api.isOnline() ? "online" : "offline");

        if (error instanceof api.OfflineError) {
          throw new Error("working_offline");
        }

        throw new Error(error.message || "Registration failed. Please try again.");
      }
    },
    [],
  );

  // ============================================
  // LOGOUT
  // ============================================

  const logout = useCallback(async () => {
    setUser(null);
    setConnectivity("connecting");
    await Promise.all([
      api.logout(),
      sessionManager.clear(),
    ]);
    setConnectivity("online");
  }, []);

  // ============================================
  // UPDATE USER
  // ============================================

  const updateUser = useCallback(
    async (updates: Partial<User>) => {
      if (!user) throw new Error("Not logged in.");

      try {
        const response = await api.put(`/users/profile`, updates);
        const updated = { ...user, ...response.user };

        // Persist to session cache
        sessionManager.setUser(updated).catch(() => {});
        sessionManager.setFullSession(updated, (await sessionManager.getToken()) || "").catch(() => {});

        setUser(updated);
        return updated;
      } catch (error: any) {
        throw new Error(error.message || "Failed to update profile");
      }
    },
    [user],
  );

  // ============================================
  // CHANGE PASSWORD
  // ============================================

  const changePassword = useCallback(
    async (currentPw: string, newPw: string) => {
      if (!user) throw new Error("Not logged in.");

      try {
        await api.post(`/users/change-password`, {
          currentPassword: currentPw,
          newPassword: newPw,
        });
        return true;
      } catch (error: any) {
        throw new Error(error.message || "Failed to change password");
      }
    },
    [user],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        connectivity,
        login,
        register,
        logout,
        updateUser,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
