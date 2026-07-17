import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const SESSION_CACHE_KEY = "localaid_user_session";
const TOKEN_SECURE_KEY = "localaid_auth_token";
const FULL_SESSION_KEY = "localaid_full_session";

const isWeb = Platform.OS === "web";

async function setSecureItem(key: string, value: string): Promise<void> {
  if (isWeb) {
    await AsyncStorage.setItem(key, value);
    return;
  }
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    await AsyncStorage.setItem(key, value);
  }
}

async function getSecureItem(key: string): Promise<string | null> {
  if (isWeb) {
    return await AsyncStorage.getItem(key);
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return await AsyncStorage.getItem(key);
  }
}

async function deleteSecureItem(key: string): Promise<void> {
  if (isWeb) {
    await AsyncStorage.removeItem(key);
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    await AsyncStorage.removeItem(key);
  }
}

/**
 * Full session data including profile, token, and metadata.
 * Stored securely for offline-first session restoration.
 */
export interface FullSession {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    avatar?: string;
    phone?: string;
    isVerified: boolean;
    location?: { lat: number; lng: number; address: string; district: string };
    notificationPrefs?: {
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
    isVerifiedByNGO?: boolean;
    completedTaskCount?: number;
    totalHoursContributed?: number;
    rating?: number;
    badges?: string[];
    displayId?: string;
  };
  token: string;
  lastLoginAt: number;
  expiresAt: number;
}

export interface CachedSession {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    avatar?: string;
    isVerified: boolean;
  };
  timestamp: number;
}

const SESSION_EXPIRY_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export const sessionManager = {
  setToken: async (token: string): Promise<void> => {
    await setSecureItem(TOKEN_SECURE_KEY, token);
  },

  getToken: async (): Promise<string | null> => {
    return await getSecureItem(TOKEN_SECURE_KEY);
  },

  setUser: async (user: any): Promise<void> => {
    try {
      const cached: CachedSession = {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          avatar: user.avatar,
          isVerified: user.isVerified,
        },
        timestamp: Date.now(),
      };
      await AsyncStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(cached));
    } catch {
      // Failed to cache user — non-critical
    }
  },

  getUser: async (): Promise<any | null> => {
    try {
      const cached = await AsyncStorage.getItem(SESSION_CACHE_KEY);
      if (!cached) return null;

      const session: CachedSession = JSON.parse(cached);
      const isExpired = Date.now() - session.timestamp > SESSION_EXPIRY_MS;

      if (isExpired) {
        await AsyncStorage.removeItem(SESSION_CACHE_KEY);
        return null;
      }

      return session.user;
    } catch {
      return null;
    }
  },

  /**
   * Store complete session data for offline restoration.
   * Includes full profile + token + metadata.
   */
  setFullSession: async (user: any, token: string): Promise<void> => {
    try {
      const session: FullSession = {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          avatar: user.avatar,
          phone: user.phone,
          isVerified: user.isVerified,
          location: user.location,
          notificationPrefs: user.notificationPrefs,
          privacy: user.privacy,
          skills: user.skills,
          isVerifiedByNGO: user.isVerifiedByNGO,
          completedTaskCount: user.completedTaskCount,
          totalHoursContributed: user.totalHoursContributed,
          rating: user.rating,
          badges: user.badges,
          displayId: user.displayId,
        },
        token,
        lastLoginAt: Date.now(),
        expiresAt: Date.now() + SESSION_EXPIRY_MS,
      };
      await setSecureItem(FULL_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Failed to cache full session — non-critical
    }
  },

  /**
   * Retrieve full session data for offline restoration.
   * Returns null if expired or not found.
   */
  getFullSession: async (): Promise<FullSession | null> => {
    try {
      const data = await getSecureItem(FULL_SESSION_KEY);
      if (!data) return null;

      const session: FullSession = JSON.parse(data);
      if (Date.now() > session.expiresAt) {
        await deleteSecureItem(FULL_SESSION_KEY);
        return null;
      }

      return session;
    } catch {
      return null;
    }
  },

  clear: async (): Promise<void> => {
    await deleteSecureItem(TOKEN_SECURE_KEY);
    await AsyncStorage.removeItem(SESSION_CACHE_KEY);
    await deleteSecureItem(FULL_SESSION_KEY);
  },

  clearUser: async (): Promise<void> => {
    await AsyncStorage.removeItem(SESSION_CACHE_KEY);
  },

  isValid: async (): Promise<boolean> => {
    try {
      const [token, user] = await Promise.all([
        sessionManager.getToken(),
        sessionManager.getUser(),
      ]);
      return !!token && !!user;
    } catch {
      return false;
    }
  },
};
