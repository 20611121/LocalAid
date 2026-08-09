import Feather from "@expo/vector-icons/Feather";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar, Card } from "@/components/UI";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";

const RANK_COLORS = ["#F59E0B", "#9CA3AF", "#B45309"];
const getPoints = (volunteer: {
  completedTaskCount?: number;
  totalHoursContributed?: number;
}) =>
  (volunteer.completedTaskCount ?? 0) * 100 +
  (volunteer.totalHoursContributed ?? 0) * 5;

export default function VolunteerLeaderboard() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { volunteers } = useData();

  const volunteerList =
    user?.role === "volunteer" && !volunteers.some((v) => v.id === user.id)
      ? [
          ...volunteers,
          {
            id: user.id,
            name: user.name,
            email: user.email,
            skills: user.skills ?? [],
            completedTaskCount: user.completedTaskCount ?? 0,
            totalHoursContributed: user.totalHoursContributed ?? 0,
            rating: user.rating ?? 0,
            isVerifiedByNGO: user.isVerifiedByNGO ?? false,
            badges: user.badges ?? [],
            district: user.location?.district ?? "",
          },
        ]
      : volunteers;
  const sorted = [...volunteerList].sort((a, b) => getPoints(b) - getPoints(a));
  const myRank = sorted.findIndex((v) => v.id === user?.id) + 1;
  const currentVolunteer = myRank > 0 ? sorted[myRank - 1] : null;
  const myPoints = currentVolunteer
    ? getPoints(currentVolunteer)
    : getPoints(user ?? {});
  const top10 = sorted.slice(0, 10);
  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LinearGradient
        colors={[colors.primary, colors.primary + "CC"]}
        style={{
          paddingTop: topPadding + 16,
          paddingBottom: 32,
          paddingHorizontal: 20,
        }}
      >
        <Text
          style={{
            fontSize: 22,
            fontWeight: "700",
            color: colors.primaryForeground,
            fontFamily: "Inter_700Bold",
            marginBottom: 4,
          }}
        >
          Leaderboard
        </Text>
        <Text
          style={{
            fontSize: 14,
            color: colors.primaryForeground + "CC",
            fontFamily: "Inter_400Regular",
            marginBottom: 20,
          }}
        >
          Top volunteers by contribution points
        </Text>

        {myRank > 0 && (
          <View
            style={{
              backgroundColor: colors.primaryForeground + "26",
              borderRadius: 14,
              padding: 14,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <View
              style={{
                backgroundColor: colors.primaryForeground + "33",
                borderRadius: 12,
                padding: 8,
              }}
            >
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "700",
                  color: colors.primaryForeground,
                  fontFamily: "Inter_700Bold",
                }}
              >
                #{myRank}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: colors.primaryForeground,
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 14,
                }}
              >
                Your Current Ranking
              </Text>
              <Text
                style={{
                  color: colors.primaryForeground + "B3",
                  fontFamily: "Inter_400Regular",
                  fontSize: 12,
                }}
              >
                Points: {myPoints.toLocaleString()} - Keep contributing to climb
                the leaderboard!
              </Text>
            </View>
            <Feather name="trending-up" size={20} color="#fff" />
          </View>
        )}
      </LinearGradient>

      <ScrollView
        contentContainerStyle={{
          padding: 20,
          paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 100,
        }}
        showsVerticalScrollIndicator={false}
      >
        {top10.slice(0, 3).length > 0 && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-end",
              justifyContent: "center",
              gap: 12,
              marginBottom: 24,
              paddingTop: 10,
            }}
          >
            {[top10[1], top10[0], top10[2]].filter(Boolean).map((vol, idx) => {
              const actualRank = idx === 0 ? 2 : idx === 1 ? 1 : 3;
              const heights = [90, 110, 80];
              return (
                <View key={vol.id} style={{ alignItems: "center", gap: 6 }}>
                  <Avatar
                    name={vol.name}
                    uri={(vol as any).avatar}
                    size={actualRank === 1 ? 52 : 42}
                  />
                  <View
                    style={{
                      width: 70,
                      height: heights[idx],
                      backgroundColor: RANK_COLORS[actualRank - 1] + "20",
                      borderRadius: 10,
                      borderTopLeftRadius: 10,
                      borderTopRightRadius: 10,
                      alignItems: "center",
                      justifyContent: "center",
                      borderTopWidth: 3,
                      borderTopColor: RANK_COLORS[actualRank - 1],
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 18,
                        color: RANK_COLORS[actualRank - 1],
                        fontFamily: "Inter_700Bold",
                      }}
                    >
                      #{actualRank}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 11,
                      color: colors.foreground,
                      fontFamily: "Inter_600SemiBold",
                      textAlign: "center",
                    }}
                    numberOfLines={1}
                  >
                    {(vol.name || "").split(" ")[0]}
                  </Text>
                  <Text
                    style={{
                      fontSize: 10,
                      color: colors.mutedForeground,
                      fontFamily: "Inter_400Regular",
                    }}
                  >
                    {getPoints(vol).toLocaleString()} pts
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        <Text
          style={{
            fontSize: 17,
            fontWeight: "700",
            color: colors.foreground,
            fontFamily: "Inter_700Bold",
            marginBottom: 12,
          }}
        >
          Top 10 Volunteers
        </Text>
        <Card style={{ gap: 0, padding: 0, overflow: "hidden" }}>
          {top10.map((vol, idx) => {
            const rank = idx + 1;
            const isMe = vol.id === user?.id;
            return (
              <View
                key={vol.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 14,
                  padding: 14,
                  backgroundColor: isMe ? colors.primary + "08" : "transparent",
                  borderBottomWidth: idx < top10.length - 1 ? 1 : 0,
                  borderBottomColor: colors.border,
                }}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontFamily: "Inter_700Bold",
                    color:
                      rank <= 3
                        ? RANK_COLORS[rank - 1]
                        : colors.mutedForeground,
                    width: 28,
                    textAlign: "center",
                  }}
                >
                  #{rank}
                </Text>
                <Avatar name={vol.name} uri={(vol as any).avatar} size={36} />
                <View style={{ flex: 1 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "600",
                        color: isMe ? colors.primary : colors.foreground,
                        fontFamily: "Inter_600SemiBold",
                      }}
                    >
                      {vol.name}
                      {isMe ? " (You)" : ""}
                    </Text>
                    {vol.isVerifiedByNGO && (
                      <Feather name="shield" size={12} color={colors.success} />
                    )}
                    {vol.badges?.[0] && (
                      <Text
                        style={{
                          fontSize: 11,
                          color: colors.warning,
                          fontFamily: "Inter_600SemiBold",
                        }}
                      >
                        {vol.badges[0]}
                      </Text>
                    )}
                  </View>
                  <Text
                    style={{
                      fontSize: 11,
                      color: colors.mutedForeground,
                      fontFamily: "Inter_400Regular",
                    }}
                  >
                    {vol.district}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: "700",
                      color: colors.foreground,
                      fontFamily: "Inter_700Bold",
                    }}
                  >
                    {getPoints(vol).toLocaleString()}
                  </Text>
                  <Text
                    style={{
                      fontSize: 10,
                      color: colors.mutedForeground,
                      fontFamily: "Inter_400Regular",
                    }}
                  >
                    points
                  </Text>
                </View>
              </View>
            );
          })}
        </Card>
      </ScrollView>
    </View>
  );
}
