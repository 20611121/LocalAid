import Feather from "@expo/vector-icons/Feather";
import React, { useCallback, useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ThemedModal from "@/components/ThemedModal";
import { Badge, Card, EmptyState, TagChip } from "@/components/UI";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";
import * as api from "@/lib/api";

function formatDate(iso?: string) {
  if (!iso) return "Unknown date";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const MAIN_TABS = ["Discover", "My Campaigns"] as const;
const STATUS_TABS = ["All", "Active", "Upcoming", "Completed", "Cancelled"];
const TAGS = ["All", "Medical", "Welfare", "Education", "Environment", "Food"];

export default function CitizenCampaigns() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { campaigns, joinCampaign, refreshData } = useData();
  const [mainTab, setMainTab] = useState<"Discover" | "My Campaigns">("Discover");
  const [selectedTag, setSelectedTag] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [joinedCampaigns, setJoinedCampaigns] = useState<any[]>([]);
  const [loadingJoined, setLoadingJoined] = useState(false);

  const fetchJoined = useCallback(async () => {
    try {
      setLoadingJoined(true);
      const result = await api.getJoinedCampaigns();
      setJoinedCampaigns(Array.isArray(result) ? result : []);
    } catch {
      // silent
    } finally {
      setLoadingJoined(false);
    }
  }, []);

  useEffect(() => {
    fetchJoined();
  }, [fetchJoined]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshData();
    await fetchJoined();
    setRefreshing(false);
  }, [refreshData, fetchJoined]);

  const [modalConfig, setModalConfig] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: "success" | "error" | "info" | "warning";
  }>({ visible: false, title: "", message: "", type: "info" });

  const published = campaigns.filter(
    (c) =>
      c.status === "published" ||
      c.status === "ongoing" ||
      c.status === "FINISHED",
  );

  const discoverList = published.filter((c) => {
    if (statusFilter !== "All") {
      const s = c.status?.toLowerCase();
      if (statusFilter === "Active" && s !== "published" && s !== "ongoing") return false;
      if (statusFilter === "Upcoming" && s !== "draft") return false;
      if (statusFilter === "Completed" && s !== "finished") return false;
      if (statusFilter === "Cancelled" && s !== "cancelled") return false;
    }
    return (
      selectedTag === "All" ||
      c.tags?.some((t) => t.toLowerCase().includes(selectedTag.toLowerCase()))
    );
  });

  const myCampaigns = joinedCampaigns.filter((c) => {
    if (statusFilter !== "All") {
      const s = c.status?.toLowerCase();
      if (statusFilter === "Active" && s !== "published" && s !== "ongoing") return false;
      if (statusFilter === "Completed" && s !== "finished") return false;
    }
    return true;
  });

  const displayList = mainTab === "My Campaigns" ? myCampaigns : discoverList;

  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  const handleJoin = async (campaignId: string, title: string) => {
    try {
      setJoiningId(campaignId);
      await joinCampaign(campaignId);
      await fetchJoined();
      setModalConfig({
        visible: true,
        title: "You have joined the campaign successfully!",
        message: `You are registered for ${title}.`,
        type: "success",
      });
    } catch (error: any) {
      setModalConfig({
        visible: true,
        title: "Could not join campaign",
        message: error.message || "Please try again.",
        type: "error",
      });
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          paddingTop: topPadding + 12,
          paddingHorizontal: 20,
          paddingBottom: 16,
          backgroundColor: colors.card,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <Text
          style={{
            fontSize: 22,
            fontWeight: "700",
            color: colors.foreground,
            fontFamily: "Inter_700Bold",
            marginBottom: 14,
          }}
        >
          Campaigns
        </Text>

        <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
          {MAIN_TABS.map((tab) => (
            <TagChip
              key={tab}
              label={tab}
              selected={mainTab === tab}
              onPress={() => {
                setMainTab(tab);
                setStatusFilter("All");
                setSelectedTag("All");
              }}
            />
          ))}
          {mainTab === "My Campaigns" && (
            <View
              style={{
                backgroundColor: colors.primary + "15",
                borderRadius: 12,
                paddingHorizontal: 10,
                paddingVertical: 4,
                alignSelf: "center",
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "600",
                  color: colors.primary,
                  fontFamily: "Inter_600SemiBold",
                }}
              >
                {myCampaigns.length}
              </Text>
            </View>
          )}
        </View>

        {mainTab === "Discover" && (
          <>
            <Card
              style={{
                backgroundColor: colors.primary + "08",
                borderColor: colors.primary + "20",
                borderWidth: 1,
                paddingVertical: 12,
                paddingHorizontal: 14,
                marginBottom: 12,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: "700",
                      color: colors.foreground,
                      fontFamily: "Inter_700Bold",
                    }}
                  >
                    Community impact in motion
                  </Text>
                  <Text
                    style={{
                      fontSize: 12,
                      color: colors.mutedForeground,
                      marginTop: 2,
                      fontFamily: "Inter_400Regular",
                    }}
                  >
                    Join campaigns that are already bringing neighbors together.
                  </Text>
                </View>
                <View
                  style={{
                    backgroundColor: colors.primary + "15",
                    borderRadius: 12,
                    padding: 8,
                  }}
                >
                  <Feather name="calendar" size={16} color={colors.primary} />
                </View>
              </View>
            </Card>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {STATUS_TABS.map((tab) => (
                  <TagChip
                    key={tab}
                    label={tab}
                    selected={statusFilter === tab}
                    onPress={() => setStatusFilter(tab)}
                  />
                ))}
              </View>
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {TAGS.map((t) => (
                  <TagChip
                    key={t}
                    label={t}
                    selected={selectedTag === t}
                    onPress={() => setSelectedTag(t)}
                  />
                ))}
              </View>
            </ScrollView>
          </>
        )}

        {mainTab === "My Campaigns" && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {["All", "Active", "Completed"].map((tab) => (
                <TagChip
                  key={tab}
                  label={tab}
                  selected={statusFilter === tab}
                  onPress={() => setStatusFilter(tab)}
                />
              ))}
            </View>
          </ScrollView>
        )}
      </View>

      {displayList.length === 0 ? (
        <EmptyState
          title={
            mainTab === "My Campaigns"
              ? "No joined campaigns"
              : "No campaigns"
          }
          description={
            mainTab === "My Campaigns"
              ? "Join a campaign from the Discover tab to see it here."
              : "No campaigns match your filter. Check back soon."
          }
          action={
            mainTab === "My Campaigns"
              ? { label: "Discover Campaigns", onPress: () => setMainTab("Discover") }
              : undefined
          }
          icon={
            <Feather name="calendar" size={32} color={colors.mutedForeground} />
          }
        />
      ) : (
        <ScrollView
          contentContainerStyle={{
            padding: 20,
            gap: 12,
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
          {displayList.map((camp) => {
            const maxVolunteers = camp.maxVolunteers ?? 0;
            const registeredCount = camp.registeredCount ?? 0;
            const spotsLeft =
              maxVolunteers > 0
                ? maxVolunteers - registeredCount
                : Number.POSITIVE_INFINITY;
            const isFull = spotsLeft <= 0;
            const hasJoined =
              !!user && camp.participants?.some((p: any) => p.userId === user.id);
            const isJoining = joiningId === camp.id;
            const tags = camp.tags ?? [];
            return (
              <Card
                key={camp.id}
                onPress={() =>
                  setModalConfig({
                    visible: true,
                    title: camp.title,
                    message: camp.description,
                    type: "info",
                  })
                }
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    marginBottom: 10,
                  }}
                >
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text
                      style={{
                        fontSize: 16,
                        fontWeight: "700",
                        color: colors.foreground,
                        fontFamily: "Inter_700Bold",
                        marginBottom: 2,
                      }}
                    >
                      {camp.title}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        color: colors.primary,
                        fontFamily: "Inter_500Medium",
                      }}
                    >
                      {camp.ngoName}
                    </Text>
                  </View>
                  {mainTab === "Discover" ? (
                    <Badge
                      label={isFull ? "Full" : "Open"}
                      variant={isFull ? "error" : "success"}
                    />
                  ) : hasJoined ? (
                    <Badge label="Joined" variant="success" />
                  ) : null}
                </View>

                <Text
                  style={{
                    fontSize: 13,
                    color: colors.mutedForeground,
                    lineHeight: 18,
                    marginBottom: 12,
                    fontFamily: "Inter_400Regular",
                  }}
                  numberOfLines={2}
                >
                  {camp.description}
                </Text>

                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: 6,
                    marginBottom: 12,
                  }}
                >
                  {tags.map((tag: string) => (
                    <Badge key={tag} label={tag} variant="default" />
                  ))}
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 16,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Feather
                      name="calendar"
                      size={12}
                      color={colors.mutedForeground}
                    />
                    <Text
                      style={{
                        fontSize: 12,
                        color: colors.mutedForeground,
                        fontFamily: "Inter_400Regular",
                      }}
                    >
                      {formatDate(camp.eventDate)}
                    </Text>
                  </View>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Feather
                      name="map-pin"
                      size={12}
                      color={colors.mutedForeground}
                    />
                    <Text
                      style={{
                        fontSize: 12,
                        color: colors.mutedForeground,
                        fontFamily: "Inter_400Regular",
                      }}
                    >
                      {camp.location?.district ?? "Unknown"}
                    </Text>
                  </View>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Feather name="users" size={12} color={colors.primary} />
                    <Text
                      style={{
                        fontSize: 12,
                        color: colors.primary,
                        fontFamily: "Inter_500Medium",
                      }}
                    >
                      {registeredCount}/{maxVolunteers}
                    </Text>
                  </View>
                </View>

                {mainTab === "Discover" && !isFull && (
                  <Pressable
                    disabled={hasJoined || isJoining}
                    onPress={() => handleJoin(camp.id, camp.title)}
                    style={{
                      marginTop: 12,
                      backgroundColor: hasJoined
                        ? colors.muted
                        : colors.primary,
                      borderRadius: 10,
                      paddingVertical: 10,
                      alignItems: "center",
                      opacity: isJoining ? 0.7 : 1,
                    }}
                  >
                    <Text
                      style={{
                        color: hasJoined ? colors.mutedForeground : "#fff",
                        fontSize: 14,
                        fontFamily: "Inter_600SemiBold",
                      }}
                    >
                      {isJoining
                        ? "Joining..."
                        : hasJoined
                          ? "Joined"
                          : "Join Campaign"}
                    </Text>
                  </Pressable>
                )}
              </Card>
            );
          })}
        </ScrollView>
      )}
      <ThemedModal
        visible={modalConfig.visible}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        onClose={() => setModalConfig((prev) => ({ ...prev, visible: false }))}
      />
    </View>
  );
}
