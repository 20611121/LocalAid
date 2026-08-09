import Feather from "@expo/vector-icons/Feather";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Badge, Card, StatCard } from "@/components/UI";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";
import * as api from "@/lib/api";
import { BADGES_CONFIG } from "@/lib/constants";

export default function VolunteerImpact() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { requests } = useData();
  const { t } = useLanguage();

  const [categoryStats, setCategoryStats] = useState<any[]>([]);
  const [monthlyStats, setMonthlyStats] = useState<any[]>([]);

  useEffect(() => {
    if (!user?.id) return;
    api.getVolunteerImpactCategories(user.id).then(setCategoryStats);
    api.getVolunteerImpactMonthly(user.id).then(setMonthlyStats);
  }, [user?.id]);

  const myCompleted = requests.filter(
    (r) =>
      r.assignedVolunteerId === user?.id &&
      ["completed", "FINISHED"].includes(r.status),
  );
  const finishedCount = myCompleted.length;
  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const maxTasks = monthlyStats.length > 0 ? Math.max(...monthlyStats.map((m: any) => m.tasks), 1) : 1;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{
        paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 100,
      }}
      showsVerticalScrollIndicator={false}
    >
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
          {t("yourImpact")}
        </Text>
        <Text
          style={{
            fontSize: 14,
            color: colors.primaryForeground + "B3",
            fontFamily: "Inter_400Regular",
            marginBottom: 20,
          }}
        >
          {t("impactSub")}
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.primaryForeground + "26",
              borderRadius: 14,
              padding: 14,
            }}
          >
            <Text
              style={{
                fontSize: 28,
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
              {t("tasksCompleted")}
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.primaryForeground + "26",
              borderRadius: 14,
              padding: 14,
            }}
          >
            <Text
              style={{
                fontSize: 28,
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
        </View>
      </LinearGradient>

      <View style={{ padding: 20 }}>
        <View style={{ flexDirection: "row", gap: 12, marginBottom: 24 }}>
          <StatCard
            label={t("peopleHelped")}
            value={finishedCount}
            icon={<Feather name="users" size={14} color={colors.success} />}
            color={colors.success}
            subtitle={t("estIndividuals")}
          />
          <StatCard
            label={t("rating")}
            value={`${user?.rating?.toFixed(1) ?? "--"} ★`}
            icon={<Feather name="star" size={14} color={colors.warning} />}
            color={colors.warning}
            subtitle={t("avgRating")}
          />
        </View>

        <Card style={{ marginBottom: 24 }}>
          <Text
            style={{
              fontSize: 16,
              fontWeight: "700",
              color: colors.foreground,
              fontFamily: "Inter_700Bold",
              marginBottom: 16,
            }}
          >
            {t("monthlyActivity")}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-end",
              gap: 10,
              height: 80,
            }}
          >
            {monthlyStats.map((m: any) => (
              <View
                key={m.month}
                style={{ flex: 1, alignItems: "center", gap: 4 }}
              >
                <View
                  style={{
                    width: "100%",
                    height: (m.tasks / maxTasks) * 60,
                    backgroundColor: colors.primary,
                    borderRadius: 4,
                    opacity: m.month === "Nov" ? 1 : 0.5,
                  }}
                />
                <Text
                  style={{
                    fontSize: 10,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_400Regular",
                  }}
                >
                  {m.month}
                </Text>
              </View>
            ))}
          </View>
        </Card>

        <Card style={{ marginBottom: 24 }}>
          <Text
            style={{
              fontSize: 16,
              fontWeight: "700",
              color: colors.foreground,
              fontFamily: "Inter_700Bold",
              marginBottom: 14,
            }}
          >
            {t("byCategory")}
          </Text>
          {categoryStats.length === 0 ? (
            <Text style={{ color: colors.mutedForeground, fontSize: 13, fontFamily: "Inter_400Regular" }}>
              {t("noDataYet")}
            </Text>
          ) : categoryStats.map((cat: any) => (
            <View key={t(cat.category)} style={{ marginBottom: 12 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  marginBottom: 4,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    color: colors.foreground,
                    fontFamily: "Inter_500Medium",
                  }}
                >
                  {t(cat.category)}
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    color: cat.color,
                    fontFamily: "Inter_600SemiBold",
                  }}
                >
                  {cat.count}
                </Text>
              </View>
              <View
                style={{
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: colors.muted,
                }}
              >
                <View
                  style={{
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: cat.color,
                    width: `${(cat.count / Math.max(...categoryStats.map((c: any) => c.count), 1)) * 100}%`,
                  }}
                />
              </View>
            </View>
          ))}
        </Card>

        <Text
          style={{
            fontSize: 17,
            fontWeight: "700",
            color: colors.foreground,
            fontFamily: "Inter_700Bold",
            marginBottom: 14,
          }}
        >
          {t("badgesEarned")}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {Object.entries(BADGES_CONFIG).map(([key, cfg]) => {
            const earned = user?.badges?.includes(key) ?? false;
            return (
              <Pressable
                key={key}
                onPress={() => Alert.alert(cfg.label, cfg.desc)}
                style={{
                  width: "47%",
                  backgroundColor: earned ? cfg.color + "12" : colors.muted,
                  borderRadius: 14,
                  padding: 16,
                  alignItems: "center",
                  gap: 8,
                  opacity: earned ? 1 : 0.4,
                  borderWidth: 1.5,
                  borderColor: earned ? cfg.color + "30" : colors.border,
                }}
              >
                <View
                  style={{
                    backgroundColor: earned ? cfg.color + "20" : colors.muted,
                    borderRadius: 20,
                    padding: 12,
                  }}
                >
                  <Feather
                    name={cfg.icon as any}
                    size={24}
                    color={earned ? cfg.color : colors.mutedForeground}
                  />
                </View>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "600",
                    color: earned ? cfg.color : colors.mutedForeground,
                    fontFamily: "Inter_600SemiBold",
                    textAlign: "center",
                  }}
                >
                  {t(key)}
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_400Regular",
                    textAlign: "center",
                  }}
                >
                  {t(key + "Desc")}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}
