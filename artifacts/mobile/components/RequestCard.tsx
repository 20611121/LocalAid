import Feather from "@expo/vector-icons/Feather";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import { Request, RequestCategory } from "@/context/DataContext";
import { Badge, Card, UrgencyBar } from "./UI";
import { CATEGORY_LABELS } from "@/lib/constants";
import { timeAgo } from "@/lib/utils";

const CATEGORY_ICONS: Record<
  RequestCategory,
  { icon: string; lib: "Feather" }
> = {
  elderly_care: { icon: "heart", lib: "Feather" },
  emergency: { icon: "alert-triangle", lib: "Feather" },
  blood_donation: { icon: "droplet", lib: "Feather" },
  welfare: { icon: "home", lib: "Feather" },
  food: { icon: "coffee", lib: "Feather" },
  medical: { icon: "activity", lib: "Feather" },
  shelter: { icon: "home", lib: "Feather" },
  education: { icon: "book", lib: "Feather" },
  other: { icon: "help-circle", lib: "Feather" },
};

const STATUS_CONFIG: Record<
  string,
  {
    label: string;
    variant: "default" | "success" | "warning" | "error" | "info" | "accent";
  }
> = {
  submitted: { label: "Submitted", variant: "info" },
  accepted: { label: "Accepted", variant: "accent" },
  in_progress: { label: "In Progress", variant: "warning" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "error" },
};

interface RequestCardProps {
  request: Request;
  compact?: boolean;
}

export default React.memo(function RequestCard({
  request,
  compact = false,
}: RequestCardProps) {
  const colors = useColors();
  const router = useRouter();
  const { label, variant } = STATUS_CONFIG[request.status] ?? {
    label: request.status,
    variant: "default" as const,
  };
  const { icon } = CATEGORY_ICONS[request.category] ?? CATEGORY_ICONS.other;

  return (
    <Card
      onPress={() => router.push(`/request/${request.id}` as any)}
      style={{ marginBottom: 10 }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 12,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            flex: 1,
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
              {request.title}
            </Text>
            <Text
              style={{
                fontSize: 12,
                color: colors.mutedForeground,
                fontFamily: "Inter_400Regular",
                marginTop: 2,
              }}
            >
              {CATEGORY_LABELS[request.category]} · {timeAgo(request.createdAt)}
            </Text>
          </View>
        </View>
        <Badge label={label} variant={variant} />
      </View>

      {!compact && (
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
          {request.description}
        </Text>
      )}

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            flexShrink: 1,
          }}
        >
          <Feather name="map-pin" size={12} color={colors.mutedForeground} />
          <Text
            style={{
              fontSize: 12,
              color: colors.mutedForeground,
              fontFamily: "Inter_400Regular",
            }}
            numberOfLines={1}
          >
            {request.location?.district ?? "Location shared soon"}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Pressable
            onPress={() =>
              router.push({
                pathname: "/chat/[taskId]",
                params: { taskId: request.id },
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
          <UrgencyBar urgency={request.urgency} />
        </View>
      </View>
    </Card>
  );
});
