import Feather from "@expo/vector-icons/Feather";
import { useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { Platform, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, EmptyState, TagChip } from "@/components/UI";
import RequestCard from "@/components/RequestCard";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";

const TABS = [
  { id: "all", labelKey: "all" as const },
  { id: "pending", labelKey: "pending" as const },
  { id: "assigned", labelKey: "assigned" as const },
  { id: "in_progress", labelKey: "inProgress" as const },
  { id: "completed", labelKey: "completed" as const },
  { id: "cancelled", labelKey: "cancelled" as const },
];

export default function CitizenRequests() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { requests, refreshData } = useData();
  const { t, language } = useLanguage();
  const [activeTab, setActiveTab] = useState("all");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshData();
    setRefreshing(false);
  }, [refreshData]);

  const myRequests = requests.filter((r) => r.citizenId === user?.id);

  const filtered = myRequests.filter((r) => {
    if (activeTab === "all") return true;
    if (activeTab === "pending") return r.status === "submitted";
    if (activeTab === "assigned") return r.status === "accepted";
    if (activeTab === "in_progress") return r.status === "in_progress";
    if (activeTab === "completed") return ["completed", "FINISHED"].includes(r.status);
    if (activeTab === "cancelled") return r.status === "cancelled";
    return true;
  });

  const topPadding = Platform.OS === "web" ? 67 : insets.top;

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
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 14,
          }}
        >
          <Text
            style={{
              fontSize: 22,
              fontWeight: "700",
              color: colors.foreground,
              fontFamily: "Inter_700Bold",
            }}
          >
            {t("myRequests")}
          </Text>
          <Button
            title={t("new")}
            onPress={() => router.push("/new-request" as any)}
            size="sm"
            icon={<Feather name="plus" size={14} color="#fff" />}
          />
        </View>

        <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
          {[
            { label: t("totalRequests"), count: myRequests.length, bg: colors.primary + "10" },
            { label: t("pending"), count: myRequests.filter((r) => r.status === "submitted").length, bg: colors.warning + "10" },
            { label: t("inProgress"), count: myRequests.filter((r) => r.status === "in_progress").length, bg: colors.accent + "10" },
            { label: t("completed"), count: myRequests.filter((r) => ["completed", "FINISHED"].includes(r.status)).length, bg: colors.success + "10" },
          ].map((stat, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                backgroundColor: stat.bg,
                borderRadius: 12,
                padding: 10,
              }}
            >
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "700",
                  color: colors.foreground,
                  fontFamily: "Inter_700Bold",
                }}
              >
                {stat.count}
              </Text>
              <Text
                style={{
                  fontSize: 10,
                  color: colors.mutedForeground,
                  fontFamily: "Inter_400Regular",
                }}
                numberOfLines={1}
              >
                {stat.label}
              </Text>
            </View>
          ))}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {TABS.map((tItem) => (
              <TagChip
                key={tItem.id}
                label={t(tItem.labelKey)}
                selected={activeTab === tItem.id}
                onPress={() => setActiveTab(tItem.id)}
              />
            ))}
          </View>
        </ScrollView>
      </View>

      {filtered.length === 0 ? (
        <EmptyState
          title={
            language === "ne" ? "अझै कुनै अनुरोधहरू छैनन्" : "No requests yet"
          }
          description={
            activeTab === "all"
              ? language === "ne"
                ? "आफ्नो पहिलो सहयोग अनुरोध पेश गर्नुहोस् र हामी तपाईंको लागि समर्थन फेला पार्नेछौं।"
                : "Submit your first help request and we'll find support for you."
              : language === "ne"
                ? `कुनै ${t(activeTab as any)} अनुरोधहरू छैनन्।`
                : `No ${t(activeTab as any).toLowerCase()} requests.`
          }
          action={
            activeTab === "all"
              ? {
                  label: t("requestHelpNow"),
                  onPress: () => router.push("/new-request" as any),
                }
              : undefined
          }
          icon={
            <Feather name="inbox" size={32} color={colors.mutedForeground} />
          }
        />
      ) : (
        <ScrollView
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
          {filtered.map((req) => (
            <RequestCard key={req.id} request={req} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}
