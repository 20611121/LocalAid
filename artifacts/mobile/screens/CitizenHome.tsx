import Feather from "@expo/vector-icons/Feather";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { Platform, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DashboardHeaderControls from "@/components/DashboardHeaderControls";
import { Avatar, Button, Card, SectionHeader, StatCard } from "@/components/UI";
import RequestCard from "@/components/RequestCard";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";
import { useConnectivity } from "@/hooks/useConnectivity";
import { useLanguage } from "@/context/LanguageContext";

const QUICK_ACTIONS = [
  {
    label: "Food",
    icon: "coffee",
    category: "food",
    labelKey: "food" as const,
  },
  {
    label: "Medical",
    icon: "activity",
    category: "medical",
    labelKey: "medical" as const,
  },
  {
    label: "Elder Care",
    icon: "heart",
    category: "elderly_care",
    labelKey: "elderly_care" as const,
  },
  {
    label: "Blood",
    icon: "droplet",
    category: "blood_donation",
    labelKey: "blood_donation" as const,
  },
  {
    label: "Education",
    icon: "book",
    category: "education",
    labelKey: "education" as const,
  },
  {
    label: "Other",
    icon: "help-circle",
    category: "other",
    labelKey: "other" as const,
  },
];

export default function CitizenHome() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const connectivity = useConnectivity();
  const { requests, notifications, campaigns, refreshData } = useData();
  const { t } = useLanguage();

  const myRequests = requests.filter((r) => r.citizenId === user?.id);
  const activeRequests = myRequests.filter(
    (r) => !["completed", "cancelled"].includes(r.status),
  );
  const unreadCount = notifications.filter(
    (n) => n.userId === user?.id && !n.read,
  ).length;
  const activeCampaigns = campaigns.filter(
    (c) => c.status === "ongoing" || c.status === "active" || c.status === "published",
  ).slice(0, 2);

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshData();
    setRefreshing(false);
  }, [refreshData]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LinearGradient
        colors={[colors.primary, colors.primary + "E0"]}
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
            marginBottom: 20,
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
              {t("goodMorning")}
            </Text>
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
              {unreadCount > 0 && (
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
                      fontWeight: "700",
                      fontFamily: "Inter_700Bold",
                    }}
                  >
                    {unreadCount}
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
              <Avatar name={user?.name ?? t("citizen")} size={38} />
            </Pressable>
          </View>
        </View>

        <Button
          title={t("requestHelpNow")}
          onPress={() => router.push("/new-request" as any)}
          variant="secondary"
          fullWidth
          size="lg"
          style={{ backgroundColor: colors.primaryForeground }}
          icon={<Feather name="plus" size={18} color={colors.primary} />}
        />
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
        <SectionHeader title={t("myActivities")} />
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 24,
          }}
        >
          <View style={{ flexBasis: "48%", flexGrow: 1, minWidth: 140 }}>
            <StatCard
              label={t("totalRequests")}
              value={myRequests.length}
              icon={<Feather name="list" size={14} color={colors.primary} />}
              color={colors.primary}
            />
          </View>
          <View style={{ flexBasis: "48%", flexGrow: 1, minWidth: 140 }}>
            <StatCard
              label={t("pending")}
              value={myRequests.filter((r) => r.status === "submitted").length}
              icon={<Feather name="clock" size={14} color={colors.warning} />}
              color={colors.warning}
            />
          </View>
          <View style={{ flexBasis: "48%", flexGrow: 1, minWidth: 140 }}>
            <StatCard
              label={t("approved")}
              value={
                myRequests.filter(
                  (r) => r.status === "accepted" || r.status === "in_progress",
                ).length
              }
              icon={
                <Feather name="thumbs-up" size={14} color={colors.accent} />
              }
              color={colors.accent}
            />
          </View>
          <View style={{ flexBasis: "48%", flexGrow: 1, minWidth: 140 }}>
            <StatCard
              label={t("completed")}
              value={
                myRequests.filter(
                  (r) => r.status === "completed" || r.status === "FINISHED",
                ).length
              }
              icon={
                <Feather name="check-circle" size={14} color={colors.success} />
              }
              color={colors.success}
            />
          </View>
        </View>

        <Card
          style={{
            backgroundColor: colors.primary + "08",
            borderColor: colors.primary + "20",
            borderWidth: 1,
            paddingVertical: 14,
            paddingHorizontal: 16,
            marginBottom: 20,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View
              style={{
                backgroundColor: colors.primary + "20",
                borderRadius: 12,
                padding: 10,
              }}
            >
              <Feather name="zap" size={18} color={colors.primary} />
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
                Need help quickly?
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  color: colors.mutedForeground,
                  marginTop: 2,
                  fontFamily: "Inter_400Regular",
                }}
              >
                Start a request in under a minute and share the support you
                need.
              </Text>
            </View>
          </View>
        </Card>

        <SectionHeader title={t("quickRequest")} />
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 10,
            marginBottom: 24,
          }}
        >
          {QUICK_ACTIONS.map((a) => (
            <Pressable
              key={a.category}
              onPress={() => router.push({ pathname: "/new-request" as any, params: { category: a.category } })}
              style={{
                flexBasis: "31%",
                minWidth: 92,
                flexGrow: 1,
                backgroundColor: colors.card,
                borderRadius: colors.radius,
                padding: 14,
                alignItems: "center",
                gap: 8,
                borderWidth: 1,
                borderColor: colors.border,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.05,
                shadowRadius: 4,
                elevation: 2,
              }}
            >
              <View
                style={{
                  backgroundColor: colors.primary + "15",
                  borderRadius: 10,
                  padding: 8,
                }}
              >
                <Feather
                  name={a.icon as any}
                  size={18}
                  color={colors.primary}
                />
              </View>
              <Text
                style={{
                  fontSize: 12,
                  color: colors.foreground,
                  fontFamily: "Inter_500Medium",
                  textAlign: "center",
                }}
              >
                {t(a.labelKey)}
              </Text>
            </Pressable>
          ))}
        </View>

        {activeRequests.length > 0 ? (
          <>
            <SectionHeader
              title={t("activeRequests")}
              action={{
                label: t("seeAll"),
                onPress: () => router.push("/(main)/requests"),
              }}
            />
            {activeRequests.slice(0, 2).map((req) => (
              <RequestCard key={req.id} request={req} />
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
                <Feather name="inbox" size={18} color={colors.primary} />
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
                  No active requests yet
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.mutedForeground,
                    marginTop: 2,
                    fontFamily: "Inter_400Regular",
                  }}
                >
                  Your current help requests will appear here once you create
                  one.
                </Text>
              </View>
            </View>
          </Card>
        )}

        <SectionHeader
          title={t("nearbyCampaigns")}
          action={{
            label: t("seeAll"),
            onPress: () => router.push("/(main)/campaigns"),
          }}
        />
        {activeCampaigns.length > 0 ? (
          activeCampaigns.map((campaign) => (
            <Pressable
              key={campaign.id}
              onPress={() => router.push(`/(main)/campaign/${campaign.id}` as any)}
            >
              <Card
                key={campaign.id}
                style={{
                  backgroundColor: colors.primary + "08",
                  borderColor: colors.primary + "20",
                  borderWidth: 1,
                  marginBottom: 10,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View
                    style={{
                      backgroundColor: colors.primary + "20",
                      borderRadius: 12,
                      padding: 10,
                    }}
                  >
                    <Feather name="calendar" size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "600",
                        color: colors.foreground,
                        fontFamily: "Inter_600SemiBold",
                      }}
                    >
                      {campaign.title}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        color: colors.mutedForeground,
                        fontFamily: "Inter_400Regular",
                      }}
                    >
                      {campaign.ngoName || t("localAid")}
                    </Text>
                  </View>
                  <Feather
                    name="chevron-right"
                    size={16}
                    color={colors.mutedForeground}
                  />
                </View>
              </Card>
            </Pressable>
          ))
        ) : (
          <Card
            style={{
              backgroundColor: colors.primary + "08",
              borderColor: colors.primary + "20",
              borderWidth: 1,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View
                style={{
                  backgroundColor: colors.primary + "20",
                  borderRadius: 12,
                  padding: 10,
                }}
              >
                <Feather name="calendar" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "600",
                    color: colors.foreground,
                    fontFamily: "Inter_600SemiBold",
                  }}
                >
                  {t("noActiveCampaigns")}
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_400Regular",
                  }}
                >
                  {t("checkBackLater")}
                </Text>
              </View>
            </View>
          </Card>
        )}
      </ScrollView>
    </View>
  );
}
