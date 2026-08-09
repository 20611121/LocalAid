import Feather from "@expo/vector-icons/Feather";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { Platform, Pressable, ScrollView, Text, View, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Badge, Button, Card, UrgencyBar } from "@/components/UI";
import MapPicker from "@/components/MapPicker";
import ThemedModal from "@/components/ThemedModal";
import { useData } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";
import { CATEGORY_LABELS } from "@/lib/constants";
import { timeAgo } from "@/lib/utils";

const STATUS_STEPS = ["submitted", "accepted", "in_progress", "completed"];
const STATUS_LABELS: Record<string, string> = {
  submitted: "Submitted",
  accepted: "Accepted",
  in_progress: "In Progress",
  completed: "Completed",
};

export default function RequestDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { requests, updateRequest, volunteers } = useData();
  const { t } = useLanguage();

  const request = requests.find((r) => r.id === id);
  const [modalVisible, setModalVisible] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  if (!request) {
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

  const currentStepIdx = STATUS_STEPS.indexOf(request.status);
  const assignedVol = volunteers.find(
    (v) => v.id === request.assignedVolunteerId,
  );

  const canCancel = ["submitted", "accepted"].includes(request.status);

  const handleCancel = () => {
    setModalVisible(true);
  };

  const confirmCancel = async () => {
    setCancelling(true);
    try {
      await updateRequest(id as string, { status: "cancelled" });
      setModalVisible(false);
      router.back();
    } catch (error) {
      Alert.alert("Error", t("couldNotCancel"));
    } finally {
      setCancelling(false);
    }
  };

  const STATUS_BADGE: Record<string, { label: string; variant: any }> = {
    submitted: { label: t("submitted"), variant: "info" },
    accepted: { label: t("accepted"), variant: "accent" },
    in_progress: { label: t("in_progress"), variant: "warning" },
    completed: { label: t("completed"), variant: "success" },
    cancelled: { label: t("cancelled"), variant: "error" },
  };

  const badgeCfg = STATUS_BADGE[request.status] ?? {
    label: request.status,
    variant: "default",
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          padding: 20,
          paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 100,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 16,
          }}
        >
          <Badge label={t(request.category)} variant="default" />
          <Badge label={t(request.status)} variant={badgeCfg.variant} />
        </View>

        <Text
          style={{
            fontSize: 22,
            fontWeight: "700",
            color: colors.foreground,
            fontFamily: "Inter_700Bold",
            marginBottom: 8,
          }}
        >
          {request.title}
        </Text>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            marginBottom: 20,
          }}
        >
          <UrgencyBar urgency={request.urgency} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Feather name="map-pin" size={12} color={colors.mutedForeground} />
            <Text
              style={{
                fontSize: 12,
                color: colors.mutedForeground,
                fontFamily: "Inter_400Regular",
              }}
            >
              {request.location?.district ?? t("detail.unknown")}
            </Text>
          </View>
          <Text
            style={{
              fontSize: 12,
              color: colors.mutedForeground,
              fontFamily: "Inter_400Regular",
            }}
          >
            {timeAgo(request.createdAt)}
          </Text>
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
            {t("progress")}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {STATUS_STEPS.map((step, idx) => {
              const isCompleted = idx <= currentStepIdx;
              const isCurrent = idx === currentStepIdx;
              return (
                <React.Fragment key={step}>
                  <View
                    style={{
                      alignItems: "center",
                      flex: idx < STATUS_STEPS.length - 1 ? 0 : undefined,
                    }}
                  >
                    <View
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: isCompleted
                          ? colors.primary
                          : colors.muted,
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: isCurrent ? 2 : 0,
                        borderColor: colors.primary + "60",
                      }}
                    >
                      {isCompleted ? (
                        <Feather name="check" size={13} color="#fff" />
                      ) : (
                        <View
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 4,
                            backgroundColor: colors.mutedForeground,
                          }}
                        />
                      )}
                    </View>
                    <Text
                      style={{
                        fontSize: 9,
                        color: isCompleted
                          ? colors.primary
                          : colors.mutedForeground,
                        fontFamily: "Inter_500Medium",
                        marginTop: 4,
                        textAlign: "center",
                        width: 50,
                      }}
                    >
                      {t(step)}
                    </Text>
                  </View>
                  {idx < STATUS_STEPS.length - 1 && (
                    <View
                      style={{
                        flex: 1,
                        height: 2,
                        backgroundColor:
                          idx < currentStepIdx ? colors.primary : colors.muted,
                        marginBottom: 12,
                      }}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </View>
        </Card>

        {assignedVol && (
          <Card
            style={{
              marginBottom: 20,
              borderColor: colors.success + "30",
              borderWidth: 1,
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <View
                style={{
                  backgroundColor: colors.success + "20",
                  borderRadius: 14,
                  padding: 10,
                }}
              >
                <Feather name="user" size={18} color={colors.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 13,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_400Regular",
                  }}
                >
                  {t("assignedVolunteer")}
                </Text>
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "700",
                    color: colors.foreground,
                    fontFamily: "Inter_700Bold",
                  }}
                >
                  {assignedVol.name}
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    marginTop: 2,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      color: colors.warning,
                      fontFamily: "Inter_500Medium",
                    }}
                  >
                    {assignedVol.rating}★
                  </Text>
                  <Text
                    style={{
                      fontSize: 12,
                      color: colors.mutedForeground,
                      fontFamily: "Inter_400Regular",
                    }}
                  >
                    · {assignedVol.completedTaskCount}{" "}
                    {t("tasksCompletedSuffix")}
                  </Text>
                </View>
              </View>
            </View>
          </Card>
        )}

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
            {t("descriptionLabel")}
          </Text>
          <Text
            style={{
              fontSize: 14,
              color: colors.mutedForeground,
              lineHeight: 21,
              fontFamily: "Inter_400Regular",
            }}
          >
            {request.description}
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
                {request.location?.address ||
                  request.location?.district ||
                  t("detail.unknownLocation")}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  color: colors.mutedForeground,
                  fontFamily: "Inter_400Regular",
                }}
              >
                {request.location?.district ?? t("detail.unknownDistrict")}
              </Text>
            </View>
          </View>
          {request.location?.lat && request.location?.lng ? (
            <MapPicker
              latitude={request.location?.lat}
              longitude={request.location?.lng}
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
          {request.timeline.map((entry, idx) => (
            <View
              key={idx}
              style={{
                flexDirection: "row",
                gap: 12,
                marginBottom: idx < request.timeline.length - 1 ? 16 : 0,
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
                {idx < request.timeline.length - 1 && (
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
                  paddingBottom: idx < request.timeline.length - 1 ? 8 : 0,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "600",
                    color: colors.foreground,
                    fontFamily: "Inter_600SemiBold",
                  }}
                >
                  {t(entry.status)}
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_400Regular",
                  }}
                >
                  {entry.note}
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_400Regular",
                    marginTop: 2,
                  }}
                >
                  {timeAgo(entry.timestamp)}
                </Text>
              </View>
            </View>
          ))}
        </Card>

        {canCancel && (
          <Button
            title={t("cancelRequest")}
            onPress={handleCancel}
            variant="outline"
            fullWidth
            size="lg"
            style={{ borderColor: colors.destructive }}
            icon={
              <Feather name="x-circle" size={16} color={colors.destructive} />
            }
          />
        )}
        {request.assignedVolunteerId && (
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
              justifyContent: "center",
              gap: 8,
              backgroundColor: colors.primary + "10",
              borderRadius: 12,
              paddingVertical: 12,
              marginTop: 12,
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
              {t("detail.chatWith")}{assignedVol?.name ?? t("detail.unknown")}
            </Text>
          </Pressable>
        )}
      </ScrollView>

      <ThemedModal
        visible={modalVisible}
        title={t("cancelRequest")}
        message={t("task.cancelConfirm")}
        type="warning"
        onClose={() => setModalVisible(false)}
        actions={[
          {
            label: t("nevermind"),
            onPress: () => setModalVisible(false),
            variant: "outline",
          },
          {
            label: t("cancelRequest"),
            onPress: confirmCancel,
            variant: "destructive",
          },
        ]}
      />
    </View>
  );
}
