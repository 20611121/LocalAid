import Feather from "@expo/vector-icons/Feather";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { Platform, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DashboardHeaderControls from "@/components/DashboardHeaderControls";
import { Avatar, Badge, Card, SectionHeader, StatCard } from "@/components/UI";
import TaskCard from "@/components/TaskCard";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";
import { useConnectivity } from "@/hooks/useConnectivity";
import { useLanguage } from "@/context/LanguageContext";

import { BADGES_CONFIG } from "@/lib/constants";

export default function VolunteerHome() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const connectivity = useConnectivity();
  const { requests, notifications, campaigns, refreshData } = useData();
  const { t } = useLanguage();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshData();
    setRefreshing(false);
  }, [refreshData]);

  const myTasks = requests.filter((r) => r.assignedVolunteerId === user?.id);
  const finishedCount = requests.filter(
    (r) => r.assignedVolunteerId === user?.id && r.status === "FINISHED",
  ).length;
  const activeCampaignsCount = campaigns.filter(
    (c: any) =>
      c.status === "ongoing" &&
      c.participants?.some((p: any) => p.userId === user?.id),
  ).length;
  const activeTasks = myTasks.filter((r) =>
    ["accepted", "in_progress"].includes(r.status),
  );
  const openTasks = requests.filter(
    (r) => r.status === "submitted" && !r.assignedVolunteerId,
  );
  const unread = notifications.filter(
    (n) => n.userId === user?.id && !n.read,
  ).length;

  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LinearGradient
        colors={[colors.primary, colors.primary + "CC"]}
        style={{
          paddingTop: topPadding + 16,
          paddingBottom: 28,
          paddingHorizontal: 20,
        }}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 16,
          }}
        >
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text
              style={{
                fontSize: 12,
                color: colors.primaryForeground + "B3",
                fontFamily: "Inter_400Regular",
              }}
            >
              {t("volunteerHomeTitle")}
            </Text>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <Text
                style={{
                  fontSize: 17,
                  fontWeight: "700",
                  color: colors.primaryForeground,
                  fontFamily: "Inter_700Bold",
                }}
              >
                {user?.name?.split(" ")[0]}
              </Text>
              {user?.isVerifiedByNGO && (
                <View
                  style={{
                    backgroundColor: colors.primaryForeground + "33",
                    borderRadius: 8,
                    paddingHorizontal: 7,
                    paddingVertical: 3,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 3,
                  }}
                >
                  <Feather
                    name="shield"
                    size={10}
                    color={colors.primaryForeground}
                  />
                  <Text
                    style={{
                      color: colors.primaryForeground,
                      fontSize: 10,
                      fontFamily: "Inter_600SemiBold",
                    }}
                  >
                    {t("verified")}
                  </Text>
                </View>
              )}
            </View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <DashboardHeaderControls />
            <Pressable
              onPress={() => router.push("/(main)/notifications")}
              style={{ position: "relative" }}
            >
              <View
                style={{
                  backgroundColor: colors.primaryForeground + "33",
                  borderRadius: 12,
                  padding: 10,
                }}
              >
                <Feather
                  name="bell"
                  size={20}
                  color={colors.primaryForeground}
                />
              </View>
              {unread > 0 && (
                <View
                  style={{
                    position: "absolute",
                    top: -2,
                    right: -2,
                    backgroundColor: colors.accent,
                    borderRadius: 10,
                    minWidth: 18,
                    height: 18,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 2,
                    borderColor: colors.primary,
                  }}
                >
                  <Text
                    style={{
                      color: colors.accentForeground,
                      fontSize: 10,
                      fontFamily: "Inter_700Bold",
                    }}
                  >
                    {unread}
                  </Text>
                </View>
              )}
            </Pressable>
            <Pressable
              onPress={() => router.push("/(main)/profile")}
              style={{
                borderRadius: 21,
                borderWidth: 2,
                borderColor: colors.primaryForeground + "80",
              }}
            >
              <Avatar name={user?.name ?? "V"} size={38} role="volunteer" />
            </Pressable>
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.primaryForeground + "26",
              borderRadius: 12,
              padding: 12,
            }}
          >
            <Text
              style={{
                fontSize: 22,
                fontWeight: "700",
                color: colors.primaryForeground,
                fontFamily: "Inter_700Bold",
              }}
            >
              {finishedCount}
            </Text>
            <Text
              style={{
                fontSize: 11,
                color: colors.primaryForeground + "B3",
                fontFamily: "Inter_400Regular",
              }}
            >
              {t("tasksDone")}
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.primaryForeground + "26",
              borderRadius: 12,
              padding: 12,
            }}
          >
            <Text
              style={{
                fontSize: 22,
                fontWeight: "700",
                color: colors.primaryForeground,
                fontFamily: "Inter_700Bold",
              }}
            >
              {user?.totalHoursContributed ?? 0}h
            </Text>
            <Text
              style={{
                fontSize: 11,
                color: colors.primaryForeground + "B3",
                fontFamily: "Inter_400Regular",
              }}
            >
              {t("hoursGiven")}
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.primaryForeground + "26",
              borderRadius: 12,
              padding: 12,
            }}
          >
            <Text
              style={{
                fontSize: 22,
                fontWeight: "700",
                color: colors.primaryForeground,
                fontFamily: "Inter_700Bold",
              }}
            >
              {activeCampaignsCount}
            </Text>
            <Text
              style={{
                fontSize: 11,
                color: colors.primaryForeground + "B3",
                fontFamily: "Inter_400Regular",
              }}
            >
              {t("activeCampaigns")}
            </Text>
          </View>
        </View>
      </LinearGradient>

      {connectivity === "offline" && (
        <View
          style={{
            backgroundColor: "#FEF3C7",
            paddingHorizontal: 20,
            paddingVertical: 10,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}
        >
          <Feather name="wifi-off" size={14} color="#92400E" />
          <Text style={{ fontSize: 13, color: "#92400E", fontFamily: "Inter_500Medium" }}>
            {t("offline") || "You're offline. Some features may be unavailable."}
          </Text>
        </View>
      )}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: 20,
          paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 100,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {(user?.badges?.length ?? 0) > 0 && (
          <>
            <SectionHeader
              title={t("yourBadges")}
              action={{
                label: t("viewAll"),
                onPress: () => router.push("/(main)/impact"),
              }}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 24 }}
            >
              <View style={{ flexDirection: "row", gap: 10, paddingRight: 20 }}>
                {(user?.badges ?? []).map((badgeKey) => {
                  const cfg = BADGES_CONFIG[
                    badgeKey as keyof typeof BADGES_CONFIG
                  ] ?? { labelKey: null, icon: "star", color: colors.primary };
                  return (
                    <View
                      key={badgeKey}
                      style={{ alignItems: "center", gap: 6 }}
                    >
                      <View
                        style={{
                          backgroundColor: cfg.color + "20",
                          borderRadius: 20,
                          padding: 14,
                          borderWidth: 2,
                          borderColor: cfg.color + "40",
                        }}
                      >
                        <Feather
                          name={cfg.icon as any}
                          size={22}
                          color={cfg.color}
                        />
                      </View>
                      <Text
                        style={{
                          fontSize: 11,
                          color: colors.mutedForeground,
                          fontFamily: "Inter_500Medium",
                          textAlign: "center",
                        }}
                      >
                        {cfg.labelKey ? t(cfg.labelKey) : badgeKey}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </>
        )}

        {activeTasks.length > 0 ? (
          <>
            <SectionHeader
              title={t("activeTasks")}
              action={{
                label: t("viewAll"),
                onPress: () => router.push("/(main)/tasks"),
              }}
            />
            {activeTasks.slice(0, 2).map((task) => (
              <TaskCard key={task.id} task={task} isAssigned />
            ))}
          </>
        ) : (
          <Card
            style={{
              padding: 16,
              marginBottom: 20,
              borderColor: colors.border,
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <View
                style={{
                  backgroundColor: colors.secondary,
                  borderRadius: 12,
                  padding: 10,
                }}
              >
                <Feather name="check-square" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "700",
                    color: colors.foreground,
                    fontFamily: "Inter_700Bold",
                  }}
                >
                  You’re all caught up
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.mutedForeground,
                    marginTop: 2,
                    fontFamily: "Inter_400Regular",
                  }}
                >
                  New volunteer tasks will appear here as soon as they’re
                  assigned.
                </Text>
              </View>
            </View>
          </Card>
        )}

        <SectionHeader
          title={t("availableTasksNearby")}
          action={{
            label: t("viewAll"),
            onPress: () => router.push("/(main)/tasks"),
          }}
        />
        {openTasks.length === 0 ? (
          <Card style={{ alignItems: "center", padding: 24 }}>
            <Feather name="check-circle" size={32} color={colors.success} />
            <Text
              style={{
                fontSize: 14,
                color: colors.mutedForeground,
                marginTop: 8,
                fontFamily: "Inter_400Regular",
              }}
            >
              {t("allTasksCovered")}
            </Text>
          </Card>
        ) : (
          openTasks
            .slice(0, 3)
            .map((task) => <TaskCard key={task.id} task={task} />)
        )}
      </ScrollView>
    </View>
  );
}
