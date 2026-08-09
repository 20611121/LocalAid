import Feather from "@expo/vector-icons/Feather";
import React, { useState, useEffect, useCallback } from "react";
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ThemedModal from "@/components/ThemedModal";
import { Badge, Card, EmptyState, TagChip } from "@/components/UI";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";
import * as api from "@/lib/api";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const TAGS = ["All", "Medical", "Welfare", "Education", "Environment", "Food"];
const STATUS_TABS = ["All", "Active", "Completed", "Cancelled"];

export default function VolunteerCampaigns() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { campaigns, joinCampaign, refreshData } = useData();
  const [selectedTag, setSelectedTag] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshData();
    setRefreshing(false);
  }, [refreshData]);

  // Tab state: 'available' or 'joined'
  const [activeSubTab, setActiveSubTab] = useState<"available" | "joined">(
    "available",
  );
  const [joinedCampaigns, setJoinedCampaigns] = useState<any[]>([]);
  const [loadingJoined, setLoadingJoined] = useState(false);

  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [errorInfo, setErrorInfo] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [infoModal, setInfoModal] = useState<{
    title: string;
    message: string;
  } | null>(null);

  // Fetch joined campaigns from the server on mount or when activeSubTab changes or campaigns change
  const fetchJoined = async () => {
    if (!user) return;
    setLoadingJoined(true);
    try {
      const data = await api.getJoinedCampaigns();
      setJoinedCampaigns(data || []);
    } catch (error) {
      if (__DEV__) console.warn("Failed to fetch joined campaigns:", error);
    } finally {
      setLoadingJoined(false);
    }
  };

  useEffect(() => {
    fetchJoined();
  }, [campaigns, activeSubTab, user]);

  const published = campaigns.filter(
    (c) =>
      c.status === "published" ||
      c.status === "ongoing" ||
      c.status === "FINISHED",
  );

  // Available campaigns are those where the user is NOT registered
  const availableCampaigns = published.filter(
    (c) => !c.participants?.some((p) => p.userId === user?.id),
  );

  const filtered = (
    activeSubTab === "available" ? availableCampaigns : joinedCampaigns
  ).filter((c) => {
    if (activeSubTab === "joined" && statusFilter !== "All") {
      const s = c.status?.toLowerCase();
      if (statusFilter === "Active" && s !== "published" && s !== "ongoing") return false;
      if (statusFilter === "Completed" && s !== "finished") return false;
      if (statusFilter === "Cancelled" && s !== "cancelled") return false;
    }
    return (
      selectedTag === "All" ||
      c.tags?.some((t: string) =>
        t.toLowerCase().includes(selectedTag.toLowerCase()),
      ) || false
    );
  });

  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  const handleJoin = async (campaignId: string, title: string) => {
    try {
      setJoiningId(campaignId);
      await joinCampaign(campaignId);
      setSuccessInfo({
        title: "Registration Successful!",
        message: `You are now registered for the campaign "${title}". We look forward to your contribution!`,
      });
      // Refresh local campaigns and joined list
      await refreshData();
      await fetchJoined();
    } catch (error: any) {
      setErrorInfo({
        title: "Could Not Register",
        message:
          error.message ||
          "Something went wrong. Please check your network and try again.",
      });
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View
        style={{
          paddingTop: topPadding + 12,
          paddingHorizontal: 20,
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

        {/* Available / Joined Sub tabs */}
        <View
          style={{
            flexDirection: "row",
            marginBottom: 16,
            backgroundColor: colors.muted,
            borderRadius: 10,
            padding: 2,
          }}
        >
          <Pressable
            onPress={() => setActiveSubTab("available")}
            style={{
              flex: 1,
              paddingVertical: 8,
              alignItems: "center",
              borderRadius: 8,
              backgroundColor:
                activeSubTab === "available" ? colors.card : "transparent",
            }}
          >
            <Text
              style={{
                fontSize: 14,
                fontFamily: "Inter_600SemiBold",
                color:
                  activeSubTab === "available"
                    ? colors.foreground
                    : colors.mutedForeground,
              }}
            >
              Available ({availableCampaigns.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setActiveSubTab("joined")}
            style={{
              flex: 1,
              paddingVertical: 8,
              alignItems: "center",
              borderRadius: 8,
              backgroundColor:
                activeSubTab === "joined" ? colors.card : "transparent",
            }}
          >
            <Text
              style={{
                fontSize: 14,
                fontFamily: "Inter_600SemiBold",
                color:
                  activeSubTab === "joined"
                    ? colors.foreground
                    : colors.mutedForeground,
              }}
            >
              Registered ({joinedCampaigns.length})
            </Text>
          </Pressable>
        </View>

        {/* Status Filters - only show for Joined tab */}
        {activeSubTab === "joined" && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginBottom: 10 }}
          >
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
        )}

        {/* Tag Filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: 14 }}
        >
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
      </View>

      {/* Main List */}
      {loadingJoined && filtered.length === 0 ? (
        <View
          style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={
            activeSubTab === "available"
              ? "No Campaigns Available"
              : "No Registered Campaigns"
          }
          description={
            activeSubTab === "available"
              ? "All campaigns joined or no new open campaigns match your filter."
              : "You haven't registered for any campaigns yet. Switch to Available to find one!"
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
          {filtered.map((camp) => {
            const spotsLeft =
              camp.maxVolunteers > 0
                ? camp.maxVolunteers - camp.registeredCount
                : Number.POSITIVE_INFINITY;
            const isFull = spotsLeft <= 0;
            const hasJoined =
              activeSubTab === "joined" ||
              camp.participants?.some((p: any) => p.userId === user?.id);

            // Get tracking status if joined
            const userParticipant = camp.participants?.find(
              (p: any) => p.userId === user?.id,
            );
            const registrationStatus = userParticipant?.status || "joined";

            const isJoining = joiningId === camp.id;

            // Map registration status to badge variant
            const getStatusVariant = (status: string) => {
              if (status === "completed" || status === "FINISHED")
                return "success";
              if (status === "cancelled") return "error";
              return "info";
            };

            return (
              <Card
                key={camp.id}
                onPress={() =>
                  setInfoModal({ title: camp.title, message: camp.description })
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

                  {activeSubTab === "joined" ? (
                    <Badge
                      label={registrationStatus.toUpperCase()}
                      variant={getStatusVariant(registrationStatus)}
                    />
                  ) : (
                    <Badge
                      label={isFull ? "Full" : "Open"}
                      variant={isFull ? "error" : "success"}
                    />
                  )}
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
                  {(camp.tags ?? []).map((tag: string) => (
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
                      {camp.location?.district || camp.district || "Nepal"}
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
                      {camp.registeredCount || 0}/{camp.maxVolunteers || 0}
                    </Text>
                  </View>
                </View>

                {activeSubTab === "available" && !isFull && (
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
                        ? "Registering..."
                        : hasJoined
                          ? "Registered"
                          : "Register / Join"}
                    </Text>
                  </Pressable>
                )}
              </Card>
            );
          })}
        </ScrollView>
      )}

      {/* Success Popup */}
      <ThemedModal
        visible={!!successInfo}
        title={successInfo?.title || "Success"}
        message={successInfo?.message || ""}
        type="success"
        onClose={() => setSuccessInfo(null)}
      />

      {/* Error Popup */}
      <ThemedModal
        visible={!!errorInfo}
        title={errorInfo?.title || "Error"}
        message={errorInfo?.message || ""}
        type="error"
        onClose={() => setErrorInfo(null)}
      />

      {/* Info Popup */}
      <ThemedModal
        visible={!!infoModal}
        title={infoModal?.title || "Info"}
        message={infoModal?.message || ""}
        type="info"
        onClose={() => setInfoModal(null)}
      />
    </View>
  );
}
