import Feather from "@expo/vector-icons/Feather";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";
import { Request } from "@/context/DataContext";
import { Badge, Button, Card, UrgencyBar } from "./UI";
import { CATEGORY_LABELS } from "@/lib/constants";
import { timeAgo } from "@/lib/utils";

const CATEGORY_ICONS: Record<string, string> = {
  elderly_care: "heart",
  emergency: "alert-triangle",
  blood_donation: "droplet",
  welfare: "home",
  food: "coffee",
  medical: "activity",
  shelter: "home",
  education: "book",
  other: "help-circle",
};

interface TaskCardProps {
  task: Request;
  onAccept?: () => void;
  onUpdateStatus?: () => void;
  isAssigned?: boolean;
}

export default React.memo(function TaskCard({
  task,
  onAccept,
  onUpdateStatus,
  isAssigned = false,
}: TaskCardProps) {
  const colors = useColors();
  const router = useRouter();
  const { t } = useLanguage();

  const handleAccept = () => {
    onAccept?.();
  };

  const icon = CATEGORY_ICONS[task.category] ?? "help-circle";
  const citizenName = task.citizenName?.split(" ")[0] ?? "Neighbor";
  const distanceLabel =
    task.urgency && task.urgency > 0
      ? (["1.2 km", "2.4 km", "0.8 km", "3.1 km", "1.7 km"][task.urgency - 1] ??
        "Nearby")
      : "Nearby";

  const getStatusColor = () => {
    switch (task.status) {
      case "completed":
        return colors.success;
      case "in_progress":
        return colors.warning;
      case "accepted":
        return colors.primary;
      case "cancelled":
        return colors.destructive;
      default:
        return colors.info;
    }
  };

  return (
    <Card
      onPress={() => router.push(`/task/${task.id}` as any)}
      style={{ marginBottom: 10 }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-start",
          gap: 12,
          marginBottom: 12,
        }}
      >
        <View
          style={{
            backgroundColor: colors.primary + "10",
            borderRadius: 12,
            padding: 10,
          }}
        >
          <Feather name={icon as any} size={18} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontSize: 15,
              fontWeight: "600",
              color: colors.foreground,
              fontFamily: "Inter_600SemiBold",
              letterSpacing: 0.1,
            }}
            numberOfLines={1}
          >
            {task.title}
          </Text>
          <Text
            style={{
              fontSize: 12,
              color: colors.mutedForeground,
              fontFamily: "Inter_400Regular",
              marginTop: 2,
            }}
          >
            {CATEGORY_LABELS[task.category]} · {citizenName}
          </Text>
        </View>
        <UrgencyBar urgency={task.urgency} />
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
        {task.description}
      </Text>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            flexShrink: 1,
            flexWrap: "wrap",
          }}
        >
          {task.location?.district && (
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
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
                {task.location?.district ?? "Location shared soon"}
              </Text>
            </View>
          )}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Feather name="navigation" size={12} color={colors.primary} />
            <Text
              style={{
                fontSize: 12,
                color: colors.primary,
                fontFamily: "Inter_500Medium",
              }}
            >
              {distanceLabel}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Feather name="clock" size={12} color={colors.mutedForeground} />
            <Text
              style={{
                fontSize: 12,
                color: colors.mutedForeground,
                fontFamily: "Inter_400Regular",
              }}
            >
              {timeAgo(task.createdAt)}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {isAssigned && (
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
                gap: 4,
                backgroundColor: colors.primary + "10",
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 5,
              }}
            >
              <Ionicons
                name="chatbubble-outline"
                size={13}
                color={colors.primary}
              />
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "600",
                  color: colors.primary,
                  fontFamily: "Inter_600SemiBold",
                }}
              >
                Chat
              </Text>
            </Pressable>
          )}
          {isAssigned ? (
            onUpdateStatus ? (
              <Button
                title={
                  task.status === "accepted"
                    ? t("citizenArrived")
                    : task.status === "in_progress"
                      ? t("markAsCompleted")
                      : task.status === "completed"
                        ? t("finishTask")
                        : "Update"
                }
                onPress={onUpdateStatus}
                size="sm"
                variant={task.status === "completed" ? "primary" : "outline"}
              />
            ) : (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  backgroundColor: colors.success + "12",
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                }}
              >
                <Feather name="check-circle" size={13} color={colors.success} />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: colors.success,
                    fontFamily: "Inter_600SemiBold",
                  }}
                >
                  {t("finished")}
                </Text>
              </View>
            )
          ) : (
            <Button title="Accept" onPress={handleAccept} size="sm" />
          )}
        </View>
      </View>
    </Card>
  );
});
