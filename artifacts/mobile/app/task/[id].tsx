import Feather from "@expo/vector-icons/Feather";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Badge, Button, Card, UrgencyBar } from "@/components/UI";
import MapPicker from "@/components/MapPicker";
import ThemedModal from "@/components/ThemedModal";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";
import { CATEGORY_LABELS } from "@/lib/constants";
import { timeAgo } from "@/lib/utils";

export default function TaskDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { requests, updateRequest } = useData();
  const { t } = useLanguage();

  const [success, setSuccess] = useState<{
    title: string;
    message: string;
    icon?: string;
    iconColor?: string;
  } | null>(null);

  const task = requests.find((r) => r.id === id);

  if (!task) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.background,
        }}
      >
        <Text
          style={{
            color: colors.mutedForeground,
            fontFamily: "Inter_400Regular",
          }}
        >
          {t("requestNotFound")}
        </Text>
      </View>
    );
  }

  const isMyTask = task.assignedVolunteerId === user?.id;
  const canAccept = task.status === "submitted" && !task.assignedVolunteerId;

  const handleAccept = async () => {
    if (Platform.OS !== "web")
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await updateRequest(task.id, {
      status: "accepted",
      assignedVolunteerId: user?.id,
      timeline: [
        ...task.timeline,
        {
          status: "accepted",
          timestamp: new Date().toISOString(),
          note: t("task.acceptedBy", { name: user?.name }),
        },
      ],
    });
    setSuccess({
      title: t("task.acceptedTitle"),
      message: t("task.acceptedDesc"),
      icon: "check-circle",
      iconColor: colors.success,
    });
  };

  const handleCheckIn = async () => {
    await updateRequest(task.id, {
      status: "in_progress",
      timeline: [
        ...task.timeline,
        {
          status: "in_progress",
          timestamp: new Date().toISOString(),
          note: t("task.checkedInBy", { name: user?.name }),
        },
      ],
    });
    setSuccess({
      title: t("task.checkedInTitle"),
      message: t("task.checkedInDesc"),
      icon: "map-pin",
      iconColor: colors.info,
    });
  };

  const handleComplete = async () => {
    await updateRequest(task.id, {
      status: "completed",
      timeline: [
        ...task.timeline,
        {
          status: "completed",
          timestamp: new Date().toISOString(),
          note: t("task.completedByVolunteer"),
        },
      ],
    });
    setSuccess({
      title: t("task.completedTitle"),
      message: t("task.completedDesc"),
      icon: "award",
      iconColor: colors.accent,
    });
  };

  const handleFinish = async () => {
    await updateRequest(task.id, {
      status: "completed",
      timeline: [
        ...task.timeline,
        {
          status: "completed",
          timestamp: new Date().toISOString(),
          note: t("task.finishedByVolunteer"),
        },
      ],
    });
    setSuccess({
      title: t("task.finishedTitle"),
      message: t("task.finishedDesc"),
      icon: "award",
      iconColor: colors.success,
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          padding: 20,
          paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 120,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 12,
          }}
        >
          <Badge label={CATEGORY_LABELS[task.category]} variant="default" />
          <UrgencyBar urgency={task.urgency} />
        </View>

        <Text
          style={{
            fontSize: 22,
            fontWeight: "700",
            color: colors.foreground,
            fontFamily: "Inter_700Bold",
            marginBottom: 6,
          }}
        >
          {task.title}
        </Text>

        <View
          style={{
            flexDirection: "row",
            gap: 12,
            alignItems: "center",
            marginBottom: 20,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Feather name="user" size={13} color={colors.mutedForeground} />
            <Text
              style={{
                fontSize: 13,
                color: colors.mutedForeground,
                fontFamily: "Inter_400Regular",
              }}
            >
              {task.citizenName.split(" ")[0]}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Feather name="map-pin" size={13} color={colors.mutedForeground} />
            <Text
              style={{
                fontSize: 13,
                color: colors.mutedForeground,
                fontFamily: "Inter_400Regular",
              }}
            >
              {task.location?.district ?? t("detail.unknown")}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Feather name="clock" size={13} color={colors.mutedForeground} />
            <Text
              style={{
                fontSize: 13,
                color: colors.mutedForeground,
                fontFamily: "Inter_400Regular",
              }}
            >
              {timeAgo(task.createdAt)}
            </Text>
          </View>
        </View>

        <Card style={{ marginBottom: 20 }}>
          <Text
            style={{
              fontSize: 14,
              fontWeight: "600",
              color: colors.foreground,
              fontFamily: "Inter_600SemiBold",
              marginBottom: 8,
            }}
          >
            {t("whatsNeeded")}
          </Text>
          <Text
            style={{
              fontSize: 14,
              color: colors.mutedForeground,
              lineHeight: 21,
              fontFamily: "Inter_400Regular",
            }}
          >
            {task.description}
          </Text>
        </Card>

        <Card style={{ marginBottom: 20 }}>
          <Text
            style={{
              fontSize: 14,
              fontWeight: "600",
              color: colors.foreground,
              fontFamily: "Inter_600SemiBold",
              marginBottom: 10,
            }}
          >
            {t("locationLabel")}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              marginBottom: 12,
            }}
          >
            <View
              style={{
                backgroundColor: colors.primary + "15",
                borderRadius: 10,
                padding: 10,
              }}
            >
              <Feather name="map-pin" size={18} color={colors.primary} />
            </View>
            <View>
              <Text
                style={{
                  fontSize: 14,
                  color: colors.foreground,
                  fontFamily: "Inter_500Medium",
                }}
              >
                {task.location?.address ||
                  task.location?.district ||
                  t("detail.unknownLocation")}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  color: colors.mutedForeground,
                  fontFamily: "Inter_400Regular",
                }}
              >
                {task.location?.district ?? t("detail.unknownDistrict")}
              </Text>
            </View>
          </View>
          {task.location?.lat && task.location?.lng ? (
            <MapPicker
              latitude={task.location?.lat}
              longitude={task.location?.lng}
              height={180}
              readOnly
            />
          ) : (
            <View
              style={{
                height: 180,
                borderRadius: 12,
                backgroundColor: colors.muted,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  color: colors.mutedForeground,
                  fontFamily: "Inter_400Regular",
                }}
              >
                {t("noCoordinates")}
              </Text>
            </View>
          )}
        </Card>

        {task.timeline.length > 0 && (
          <Card style={{ marginBottom: 20 }}>
            <Text
              style={{
                fontSize: 14,
                fontWeight: "600",
                color: colors.foreground,
                fontFamily: "Inter_600SemiBold",
                marginBottom: 12,
              }}
            >
              {t("timelineLabel")}
            </Text>
            {task.timeline.map((entry, idx) => (
              <View
                key={idx}
                style={{
                  flexDirection: "row",
                  gap: 12,
                  marginBottom: idx < task.timeline.length - 1 ? 14 : 0,
                }}
              >
                <View style={{ alignItems: "center" }}>
                  <View
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: colors.primary,
                    }}
                  />
                  {idx < task.timeline.length - 1 && (
                    <View
                      style={{
                        width: 2,
                        flex: 1,
                        backgroundColor: colors.border,
                        marginTop: 4,
                      }}
                    />
                  )}
                </View>
                <View
                  style={{
                    flex: 1,
                    paddingBottom: idx < task.timeline.length - 1 ? 6 : 0,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: colors.foreground,
                      fontFamily: "Inter_600SemiBold",
                    }}
                  >
                    {entry.note}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11,
                      color: colors.mutedForeground,
                      fontFamily: "Inter_400Regular",
                    }}
                  >
                    {timeAgo(entry.timestamp)}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        )}
      </ScrollView>

      <View
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 10,
          padding: 20,
          backgroundColor: colors.card,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 16,
        }}
      >
        {canAccept && (
          <Button
            title={t("acceptTask")}
            onPress={handleAccept}
            fullWidth
            size="lg"
            icon={<Feather name="check" size={16} color="#fff" />}
          />
        )}
        {isMyTask && (
          <Pressable
            onPress={() =>
              router.push({
                pathname: "/chat/[taskId]",
                params: { taskId: task.id },
              } as any)
            }
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              backgroundColor: colors.primary + "10",
              borderRadius: 12,
              paddingVertical: 12,
              marginBottom: 12,
            }}
          >
            <Ionicons name="chatbubble-outline" size={18} color={colors.primary} />
            <Text
              style={{
                fontSize: 15,
                fontWeight: "600",
                color: colors.primary,
                fontFamily: "Inter_600SemiBold",
              }}
            >
              {t("detail.chatWith")}{task.citizenName.split(" ")[0]}
            </Text>
          </Pressable>
        )}
        {isMyTask && task.status === "accepted" && (
          <Button
            title={t("citizenArrived")}
            onPress={handleCheckIn}
            fullWidth
            size="lg"
            variant="accent"
            icon={<Feather name="map-pin" size={16} color="#fff" />}
          />
        )}
        {isMyTask && task.status === "in_progress" && (
          <Button
            title={t("markAsCompleted")}
            onPress={handleComplete}
            fullWidth
            size="lg"
            icon={<Feather name="check-circle" size={16} color="#fff" />}
          />
        )}
        {isMyTask && task.status === "completed" && (
          <Button
            title={t("finishTask")}
            onPress={handleFinish}
            fullWidth
            size="lg"
            icon={<Feather name="flag" size={16} color="#fff" />}
          />
        )}
        {!isMyTask && task.status === "completed" && (
          <View
            style={{
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Feather name="check-circle" size={18} color={colors.success} />
            <Text
              style={{
                fontSize: 15,
                color: colors.success,
                fontFamily: "Inter_600SemiBold",
              }}
            >
              {t("taskCompletedStatus")}
            </Text>
          </View>
        )}
      </View>

      <ThemedModal
        visible={!!success}
        title={success?.title ?? ""}
        message={success?.message ?? ""}
        type={success?.icon === "map-pin" ? "info" : "success"}
        onClose={() => setSuccess(null)}
      />
    </View>
  );
}
