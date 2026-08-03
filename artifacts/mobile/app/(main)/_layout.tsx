import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { Tabs, useRouter } from "expo-router";
import React, { useEffect } from "react";
import { Platform, StyleSheet, View, useColorScheme } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";

type TabConfig = {
  name: string;
  title: string;
  icon: string;
  iconFocused?: string;
};

const SCREEN_TRANSLATION_KEYS: Record<string, any> = {
  index: "home",
  requests: "requests",
  campaigns: "campaigns",
  notifications: "notifications",
  tasks: "tasks",
  impact: "impact",
  leaderboard: "leaderboard",
  profile: "profile",
};

const CITIZEN_TABS: TabConfig[] = [
  { name: "index", title: "Home", icon: "home" },
  { name: "requests", title: "My Requests", icon: "list" },
  { name: "campaigns", title: "Campaigns", icon: "calendar" },
  { name: "notifications", title: "Notifications", icon: "bell" },
  { name: "profile", title: "Profile", icon: "user" },
];

const VOLUNTEER_TABS: TabConfig[] = [
  { name: "index", title: "Dashboard", icon: "home" },
  { name: "tasks", title: "Tasks", icon: "check-square" },
  { name: "campaigns", title: "Campaigns", icon: "calendar" },
  { name: "notifications", title: "Notifications", icon: "bell" },
  { name: "profile", title: "Profile", icon: "user" },
];

const ALL_SCREENS = [
  "index",
  "requests",
  "campaigns",
  "notifications",
  "tasks",
  "impact",
  "leaderboard",
  "profile",
];

export default function MainTabLayout() {
  const { user, isLoading } = useAuth();
  const colors = useColors();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useLanguage();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [user, isLoading]);

  const activeTabs = user?.role === "volunteer" ? VOLUNTEER_TABS : CITIZEN_TABS;

  const activeTabNames = activeTabs.map((t) => t.name);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          bottom: 0,
          height: 64 + insets.bottom,
          paddingTop: Math.max(6, isIOS ? 10 : 6),
          paddingBottom: insets.bottom || 12,
          alignItems: "center",
          backgroundColor: isIOS ? "transparent" : colors.tabBar,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.tabBarBorder,
          elevation: 0,
          overflow: "visible",
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView
              intensity={100}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: colors.tabBar },
              ]}
            />
          ),
        tabBarLabelStyle: {
          fontSize: 12,
          fontFamily: "Inter_500Medium",
          marginBottom: Math.max(
            6,
            insets.bottom ? Math.round(insets.bottom / 2) : 6,
          ),
          lineHeight: 16,
        },
      }}
    >
      {ALL_SCREENS.map((screenName) => {
        const tabConfig = activeTabs.find((t) => t.name === screenName);
        const isHidden = !activeTabNames.includes(screenName);
        const translationKey = SCREEN_TRANSLATION_KEYS[screenName];

        return (
          <Tabs.Screen
            key={screenName}
            name={screenName}
            options={{
              title: translationKey
                ? t(translationKey)
                : (tabConfig?.title ?? screenName),
              href: isHidden ? null : undefined,
              tabBarIcon: ({ color }) => (
                <Feather
                  name={(tabConfig?.icon ?? "circle") as any}
                  size={20}
                  color={color}
                />
              ),
            }}
          />
        );
      })}
    </Tabs>
  );
}
