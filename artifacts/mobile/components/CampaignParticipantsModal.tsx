import Feather from "@expo/vector-icons/Feather";
import React, { useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ActivityIndicator,
} from "react-native";
import { Badge, Avatar } from "@/components/UI";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";
import * as api from "@/lib/api";

interface CampaignParticipantsModalProps {
  visible: boolean;
  campaignId: string;
  onClose: () => void;
}

export default function CampaignParticipantsModal({
  visible,
  campaignId,
  onClose,
}: CampaignParticipantsModalProps) {
  const colors = useColors();
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const [participants, setParticipants] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible && campaignId) {
      loadParticipants();
    }
  }, [visible, campaignId]);

  const loadParticipants = async () => {
    setLoading(true);
    try {
      const data = await api.getCampaignParticipants(campaignId);
      setParticipants(data || []);
    } catch (err) {
      if (__DEV__) console.warn("Failed to load participants:", err);
      setParticipants([]);
    } finally {
      setLoading(false);
    }
  };

  const filtered = participants.filter((p) => {
    const matchesSearch = p.user?.name
      ?.toLowerCase()
      .includes(search.toLowerCase());
    const matchesRole =
      roleFilter === "All" || p.role.toLowerCase() === roleFilter.toLowerCase();
    const matchesStatus =
      statusFilter === "All" ||
      p.status.toLowerCase() === statusFilter.toLowerCase();
    return matchesSearch && matchesRole && matchesStatus;
  });

  const getStatusColor = (status: string) => {
    if (status === "completed" || status === "resolved") return "success";
    if (status === "cancelled") return "error";
    return "info";
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.header,
            { borderBottomColor: colors.border, backgroundColor: colors.card },
          ]}
        >
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>
            {t("participants.title", { count: filtered.length })}
          </Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Feather name="x" size={22} color={colors.foreground} />
          </Pressable>
        </View>

        <View
          style={[
            styles.filtersContainer,
            { backgroundColor: colors.card, borderBottomColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: colors.muted,
                borderColor: "transparent",
              },
            ]}
          >
            <Feather name="search" size={16} color={colors.mutedForeground} />
            <TextInput
              style={[styles.searchInput, { color: colors.foreground }]}
              placeholder={t("participants.search")}
              placeholderTextColor={colors.mutedForeground}
              value={search}
              onChangeText={setSearch}
            />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginTop: 12 }}
          >
            <View style={{ flexDirection: "row", gap: 8 }}>
              {[t("participants.all"), t("participants.volunteer"), t("participants.coordinator")].map((role) => (
                <Pressable
                  key={role}
                  onPress={() => setRoleFilter(role)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor:
                        roleFilter === role ? colors.primary : colors.muted,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color:
                        roleFilter === role
                          ? colors.primaryForeground
                          : colors.mutedForeground,
                      fontSize: 12,
                      fontFamily: "Inter_500Medium",
                    }}
                  >
                    {role}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </View>

        {loading ? (
          <View
            style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
          >
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 16, gap: 10 }}
          >
            {filtered.length === 0 ? (
              <Text
                style={{
                  textAlign: "center",
                  color: colors.mutedForeground,
                  marginTop: 40,
                  fontFamily: "Inter_400Regular",
                }}
              >
                {t("participants.none")}
              </Text>
            ) : (
              filtered.map((p, idx) => (
                <View
                  key={p.user?.id ?? `${p.joinedAt}-${idx}`}
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.card,
                    },
                  ]}
                >
                  <View style={styles.cardHeader}>
                    <Avatar name={p.user?.name || "User"} size={42} />
                    <View style={styles.cardInfo}>
                      <Text
                        style={[styles.cardName, { color: colors.foreground }]}
                      >
                        {p.user?.name || t("participants.unknownUser")}
                      </Text>
                      <Text
                        style={[
                          styles.cardRole,
                          { color: colors.mutedForeground },
                        ]}
                      >
                        {p.role.charAt(0).toUpperCase() + p.role.slice(1)} ·
                        {t("participants.joined")}{new Date(p.joinedAt).toLocaleDateString()}
                      </Text>
                    </View>
                    <Badge
                      label={p.status.toUpperCase()}
                      variant={getStatusColor(p.status)}
                    />
                  </View>
                  <View
                    style={[
                      styles.cardFooter,
                      { borderTopColor: colors.border },
                    ]}
                  >
                    <View style={styles.stat}>
                      <Feather
                        name="check-circle"
                        size={14}
                        color={colors.primary}
                      />
                      <Text
                        style={{
                          color: colors.foreground,
                          fontSize: 13,
                          marginLeft: 6,
                          fontFamily: "Inter_500Medium",
                        }}
                      >
                        {t("participants.tasksCompleted")}{p.tasksCompleted || 0}
                      </Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 50 : 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.3,
  },
  closeBtn: { padding: 4 },
  filtersContainer: { padding: 16, borderBottomWidth: 1 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 100,
  },
  card: {
    padding: 16,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  cardInfo: { flex: 1, marginLeft: 12 },
  cardName: {
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    marginBottom: 2,
    letterSpacing: 0.1,
  },
  cardRole: { fontSize: 12, fontFamily: "Inter_400Regular" },
  cardFooter: { flexDirection: "row", paddingTop: 12, borderTopWidth: 1 },
  stat: { flexDirection: "row", alignItems: "center" },
});
