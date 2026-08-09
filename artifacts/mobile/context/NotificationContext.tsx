import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { useAuth } from "./AuthContext";
import { registerPushToken, getApiBaseUrl, getAuthTokenSync } from "@/lib/api";
import { connectRealtime, disconnectRealtime, onRealtimeEvent } from "@/lib/realtime";

let Notifications: any = null;
let Device: any = null;

const isExpoGo = Constants.executionEnvironment === "storeClient";

if (!isExpoGo) {
  try {
    Notifications = require("expo-notifications");
    Device = require("expo-device");
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  } catch {
    // expo-notifications not installed — push notifications disabled
  }
}

// Real-time WebSocket event emitter
type WsUpdateListener = () => void;
const wsListeners = new Set<WsUpdateListener>();

export function onWsUpdate(listener: WsUpdateListener): () => void {
  wsListeners.add(listener);
  return () => wsListeners.delete(listener);
}

export function emitWsUpdate() {
  wsListeners.forEach((l) => {
    try { l(); } catch {}
  });
}

interface NotificationContextType {
  expoPushToken: string | null;
  lastNotification: any | null;
}

const NotificationContext = createContext<NotificationContextType>({
  expoPushToken: null,
  lastNotification: null,
});

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [lastNotification, setLastNotification] = useState<any | null>(null);
  const { user } = useAuth();
  const notificationListener = useRef<any>(null);
  const responseListener = useRef<any>(null);

  useEffect(() => {
    if (!Notifications || !Device) return;

    try {
      notificationListener.current =
        Notifications.addNotificationReceivedListener((notification: any) => {
          setLastNotification(notification);
        });

      responseListener.current =
        Notifications.addNotificationResponseReceivedListener(
          (response: any) => {
            // Notification tapped — handled by screen navigation
          },
        );
    } catch {}

    return () => {
      try {
        if (notificationListener.current)
          Notifications.removeNotificationSubscription(
            notificationListener.current,
          );
        if (responseListener.current)
          Notifications.removeNotificationSubscription(responseListener.current);
      } catch {}
    };
  }, []);

  // Connect real-time WebSocket when user logs in
  useEffect(() => {
    if (user) {
      const baseUrl = getApiBaseUrl().replace("/api", "");
      const token = getAuthTokenSync();
      connectRealtime(baseUrl, user.id, user.role, token ?? undefined);

      const unsub = onRealtimeEvent(() => {
        emitWsUpdate();
      });

      return () => {
        unsub();
        disconnectRealtime();
      };
    }
    return undefined;
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (expoPushToken && user?.id) {
      registerPushToken(user.id, expoPushToken).catch(() => {});
    }
  }, [expoPushToken, user?.id]);

  useEffect(() => {
    if (isExpoGo || !Notifications || !Device) return;
    if (Platform.OS === "web" || !Device.isDevice) return;

    (async () => {
      try {
        const { status: existingStatus } =
          await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== "granted") {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus !== "granted") return;

        const tokenData = await Notifications.getExpoPushTokenAsync();
        setExpoPushToken(tokenData.data);

        if (Platform.OS === "android") {
          await Notifications.setNotificationChannelAsync("default", {
            name: "default",
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
          });
        }
      } catch {}
    })();
  }, []);

  return (
    <NotificationContext.Provider value={{ expoPushToken, lastNotification }}>
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationContext);
