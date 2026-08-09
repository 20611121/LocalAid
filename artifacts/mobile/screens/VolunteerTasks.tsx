import Feather from "@expo/vector-icons/Feather";
import React, { useCallback, useState } from "react";
import { Platform, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EmptyState, TagChip } from "@/components/UI";
import TaskCard from "@/components/TaskCard";
import ThemedModal, { ModalType } from "@/components/ThemedModal";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";

const TABS = [
  { id: "available", labelKey: "available" as const },
  { id: "accepted", labelKey: "accepted" as const },
  { id: "in_progress", labelKey: "inProgress" as const },
  { id: "completed", labelKey: "completed" as const },
  { id: "finished", labelKey: "finished" as any },
];

export default function VolunteerTasks() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { requests, updateRequest, refreshData } = useData();
  const { t, language } = useLanguage();
  const [tab, setTab] = useState("available");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshData();
    setRefreshing(false);
  }, [refreshData]);

  const available = requests.filter(
    (r) => r.status === "submitted" && !r.assignedVolunteerId,
  );
  const accepted = requests.filter(
    (r) =>
      r.assignedVolunteerId === user?.id && r.status === "accepted",
  );
  const inProgress = requests.filter(
    (r) =>
      r.assignedVolunteerId === user?.id && r.status === "in_progress",
  );
  const completed = requests.filter(
    (r) => r.assignedVolunteerId === user?.id && r.status === "completed",
  );
  const finished = requests.filter(
    (r) => r.assignedVolunteerId === user?.id && r.status === "FINISHED",
  );

  const shown =
    tab === "available"
      ? available
      : tab === "accepted"
        ? accepted
        : tab === "in_progress"
          ? inProgress
          : tab === "completed"
            ? completed
            : finished;
  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  const [modalConfig, setModalConfig] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: ModalType;
    actions?: {
      label: string;
      onPress: () => void;
      variant?: "primary" | "secondary" | "outline" | "destructive";
    }[];
  }>({ visible: false, title: "", message: "", type: "info" });

  const handleAccept = async (taskId: string) => {
    try {
      await updateRequest(taskId, {
        status: "accepted",
        assignedVolunteerId: user?.id,
        timeline: [
          ...(requests.find((r) => r.id === taskId)?.timeline ?? []),
          {
            status: "accepted",
            timestamp: new Date().toISOString(),
            note: `Accepted by ${user?.name}`,
          },
        ],
      });
      setModalConfig({
        visible: true,
        title: language === "ne" ? "कार्य स्वीकार गरियो!" : "Task Accepted!",
        message:
          language === "ne"
            ? "नागरिकलाई सूचित गरिएको छ। तपाईं आइपुगेपछि चेक-इन गर्नुहोस्।"
            : "The citizen has been notified. Check-in when you arrive.",
        type: "success",
      });
    } catch (error: any) {
      setModalConfig({
        visible: true,
        title: "Error",
        message:
          error.message || language === "ne"
            ? "कार्य स्वीकार गर्न असफल। कृपया पुनः प्रयास गर्नुहोस्।"
            : "Failed to accept task. It may have been taken by another volunteer.",
        type: "error",
      });
    }
  };

  const handleUpdateStatus = (taskId: string) => {
    const task = requests.find((r) => r.id === taskId);
    if (!task) return;

    if (task.status === "accepted") {
      setModalConfig({
        visible: true,
        title: language === "ne" ? "नागरिक आइपुगेको छ" : "Citizen Arrived?",
        message:
          language === "ne"
            ? "के तपाईं नागरिकको स्थानमा पुगिसक्नुभएको छ?"
            : "Have you arrived at the citizen's location?",
        type: "info",
        actions: [
          {
            label: language === "ne" ? "हो, म आइपुगेँ" : "Yes, I've Arrived",
            variant: "primary",
            onPress: () => {
              setModalConfig((prev) => ({ ...prev, visible: false }));
              updateRequest(taskId, {
                status: "in_progress",
                timeline: [
                  ...(task.timeline ?? []),
                  {
                    status: "in_progress",
                    timestamp: new Date().toISOString(),
                    note: `Citizen arrived — ${user?.name}`,
                  },
                ],
              }).catch((error: any) => {
                setModalConfig({
                  visible: true,
                  title: "Error",
                  message: error.message || "Failed to update status.",
                  type: "error",
                });
              });
            },
          },
          {
            label: language === "ne" ? "रद्द" : "Cancel",
            variant: "outline",
            onPress: () =>
              setModalConfig((prev) => ({ ...prev, visible: false })),
          },
        ],
      });
    } else if (task.status === "in_progress") {
      setModalConfig({
        visible: true,
        title:
          language === "ne" ? "कार्य सम्पन्न गर्नुहोस्" : "Complete Task?",
        message:
          language === "ne"
            ? "के कार्य सम्पन्न भइसकेको छ?"
            : "Has the task been completed?",
        type: "info",
        actions: [
          {
            label: language === "ne" ? "हो, सम्पन्न भयो" : "Yes, Task Completed",
            variant: "primary",
            onPress: () => {
              setModalConfig((prev) => ({ ...prev, visible: false }));
              updateRequest(taskId, {
                status: "completed",
                timeline: [
                  ...(task.timeline ?? []),
                  {
                    status: "completed",
                    timestamp: new Date().toISOString(),
                    note: `Task completed — ${user?.name}`,
                  },
                ],
              }).catch((error: any) => {
                setModalConfig({
                  visible: true,
                  title: "Error",
                  message: error.message || "Failed to update status.",
                  type: "error",
                });
              });
            },
          },
          {
            label: language === "ne" ? "रद्द" : "Cancel",
            variant: "outline",
            onPress: () =>
              setModalConfig((prev) => ({ ...prev, visible: false })),
          },
        ],
      });
    }
  };

  const handleFinish = (taskId: string) => {
    const task = requests.find((r) => r.id === taskId);
    if (!task) return;
    setModalConfig({
      visible: true,
      title: language === "ne" ? "कार्य समाप्त गर्नुहोस्" : "Finish Task?",
      message:
        language === "ne"
          ? "यो कार्यलाई समाप्त भएको रूपमा चिन्ह लगाउनुहोस्।"
          : "Mark this task as finished. This cannot be undone.",
      type: "info",
      actions: [
        {
          label: language === "ne" ? "समाप्त गर्नुहोस्" : "Finish",
          variant: "primary",
          onPress: () => {
            setModalConfig((prev) => ({ ...prev, visible: false }));
            updateRequest(taskId, {
              status: "FINISHED",
              timeline: [
                ...(task.timeline ?? []),
                {
                  status: "FINISHED",
                  timestamp: new Date().toISOString(),
                  note: `Task finished — ${user?.name}`,
                },
              ],
            }).catch((error: any) => {
              setModalConfig({
                visible: true,
                title: "Error",
                message: error.message || "Failed to finish task.",
                type: "error",
              });
            });
          },
        },
        {
          label: language === "ne" ? "रद्द" : "Cancel",
          variant: "outline",
          onPress: () =>
            setModalConfig((prev) => ({ ...prev, visible: false })),
        },
      ],
    });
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
          {t("tasks")}
        </Text>
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.primary + "10",
              borderRadius: 12,
              padding: 12,
            }}
          >
            <Text
              style={{
                fontSize: 18,
                fontWeight: "700",
                color: colors.foreground,
                fontFamily: "Inter_700Bold",
              }}
            >
              {available.length}
            </Text>
            <Text
              style={{
                fontSize: 12,
                color: colors.mutedForeground,
                fontFamily: "Inter_400Regular",
              }}
            >
              {t("available")}
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.warning + "10",
              borderRadius: 12,
              padding: 12,
            }}
          >
            <Text
              style={{
                fontSize: 18,
                fontWeight: "700",
                color: colors.foreground,
                fontFamily: "Inter_700Bold",
              }}
            >
              {accepted.length}
            </Text>
            <Text
              style={{
                fontSize: 12,
                color: colors.mutedForeground,
                fontFamily: "Inter_400Regular",
              }}
            >
              {t("accepted")}
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.success + "10",
              borderRadius: 12,
              padding: 12,
            }}
          >
            <Text
              style={{
                fontSize: 18,
                fontWeight: "700",
                color: colors.foreground,
                fontFamily: "Inter_700Bold",
              }}
            >
              {inProgress.length}
            </Text>
            <Text
              style={{
                fontSize: 12,
                color: colors.mutedForeground,
                fontFamily: "Inter_400Regular",
              }}
            >
              {t("inProgress")}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {TABS.map((tItem) => (
            <TagChip
              key={tItem.id}
              label={t(tItem.labelKey)}
              selected={tab === tItem.id}
              onPress={() => setTab(tItem.id)}
            />
          ))}
        </View>
      </View>

      {shown.length === 0 ? (
        <EmptyState
          title={
            tab === "available"
              ? language === "ne"
                ? "कुनै कार्य उपलब्ध छैन"
                : "No tasks available"
              : tab === "accepted"
                ? language === "ne"
                  ? "कुनै स्वीकार गरिएका कार्यहरू छैनन्"
                  : "No accepted tasks"
                : tab === "in_progress"
                  ? language === "ne"
                    ? "कुनै प्रगतिमा भएका कार्यहरू छैनन्"
                    : "No tasks in progress"
                  : tab === "completed"
                    ? language === "ne"
                      ? "कुनै पूरा भएका कार्यहरू छैनन्"
                      : "No completed tasks"
                    : "No finished tasks"
          }
          description={
            tab === "available"
              ? language === "ne"
                ? "सबै नजिकका अनुरोधहरू पूरा गरिएका छन्। छिट्टै फेरि जाँच गर्नुहोस्।"
                : "All nearby requests are covered. Check back soon or expand your service radius."
              : tab === "accepted"
                ? language === "ne"
                  ? "सुरु गर्न उपलब्ध ट्याबबाट कार्य स्वीकार गर्नुहोस्।"
                  : "Accept a task from the Available tab to get started."
                : tab === "in_progress"
                  ? language === "ne"
                    ? "तपाईं वर्तमानमा कुनै कार्यमा काम गर्दै हुनुहुन्न।"
                    : "You're not currently working on any tasks."
                    : tab === "completed"
                      ? language === "ne"
                        ? "तपाईंको पूरा भएका कार्यहरू यहाँ देखा पर्नेछ।"
                        : "Your completed tasks will appear here."
                      : "Your finished tasks will appear here."
          }
          icon={
            <Feather
              name={tab === "completed" ? "check-circle" : "clipboard"}
              size={32}
              color={colors.mutedForeground}
            />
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
          {tab === "available" && (
            <View
              style={{
                backgroundColor: colors.primary + "10",
                borderRadius: 10,
                padding: 12,
                flexDirection: "row",
                gap: 8,
                marginBottom: 16,
                alignItems: "center",
              }}
            >
              <Feather name="zap" size={14} color={colors.primary} />
              <Text
                style={{
                  fontSize: 12,
                  color: colors.primary,
                  fontFamily: "Inter_500Medium",
                  flex: 1,
                }}
              >
                {language === "ne"
                  ? "कार्यहरू दूरी र सीप मिलान द्वारा वर्गीकृत छन्। तपाईंको लागि शीर्ष विकल्पहरू पहिले।"
                  : "Tasks are ranked by distance and skill match. Top picks for you first."}
              </Text>
            </View>
          )}
          {shown.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              isAssigned={tab === "accepted" || tab === "in_progress" || tab === "completed" || tab === "finished"}
              onAccept={tab === "finished" ? undefined : () => handleAccept(task.id)}
              onUpdateStatus={
                task.status === "completed"
                  ? () => handleFinish(task.id)
                  : task.status === "FINISHED"
                    ? undefined
                    : () => handleUpdateStatus(task.id)
              }
            />
          ))}
        </ScrollView>
      )}

      <ThemedModal
        visible={modalConfig.visible}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        actions={modalConfig.actions}
        onClose={() => setModalConfig((prev) => ({ ...prev, visible: false }))}
      />
    </View>
  );
}
