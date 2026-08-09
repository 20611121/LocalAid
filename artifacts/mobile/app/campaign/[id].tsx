import Feather from "@expo/vector-icons/Feather";
import { useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  Text,
  View,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Badge, Button, Card } from "@/components/UI";
import MapPicker from "@/components/MapPicker";
import ThemedModal from "@/components/ThemedModal";
import CampaignParticipantsModal from "@/components/CampaignParticipantsModal";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";

export default function CampaignDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const { user } = useAuth();
  const { campaigns, joinCampaign } = useData();
  const [joined, setJoined] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);

  const campaign = campaigns.find((c) => c.id === id);

  if (!campaign) {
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

  const maxVolunteers = campaign.maxVolunteers ?? 0;
  const registeredCount = campaign.registeredCount ?? 0;
  const spotsLeft =
    maxVolunteers > 0
      ? maxVolunteers - registeredCount
      : Number.POSITIVE_INFINITY;
  const pct =
    maxVolunteers > 0 ? Math.round((registeredCount / maxVolunteers) * 100) : 0;
  const hasJoined =
    !!user && campaign.participants?.some((p) => p.userId === user.id);

  const handleJoin = async () => {
    try {
      setIsJoining(true);
      await joinCampaign(campaign.id);
      setJoined(true);
    } catch (error: any) {
      Alert.alert(
        t("campaignDetail.couldNotJoin"),
        error.message || t("campaignDetail.tryAgain"),
      );
    } finally {
      setIsJoining(false);
    }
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
            marginBottom: 12,
          }}
        >
          <Badge label={campaign.ngoName} variant="default" />
          <Badge
            label={campaign.status}
            variant={campaign.status === "published" ? "success" : "info"}
          />
        </View>

        <Text
          style={{
            fontSize: 24,
            fontWeight: "700",
            color: colors.foreground,
            fontFamily: "Inter_700Bold",
            marginBottom: 12,
          }}
        >
          {campaign.title}
        </Text>

        <Text
          style={{
            fontSize: 15,
            color: colors.mutedForeground,
            lineHeight: 22,
            fontFamily: "Inter_400Regular",
            marginBottom: 20,
          }}
        >
          {campaign.description}
        </Text>

        <Card style={{ marginBottom: 16 }}>
          <View style={{ flexDirection: "row", gap: 20, marginBottom: 12 }}>
            <View style={{ flex: 1 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  marginBottom: 4,
                }}
              >
                <Feather name="calendar" size={14} color={colors.primary} />
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_400Regular",
                  }}
                >
                  {t("campaignDetail.date")}
                </Text>
              </View>
              <Text
                style={{
                  fontSize: 14,
                  color: colors.foreground,
                  fontFamily: "Inter_600SemiBold",
                }}
              >
                {campaign.eventDate
                  ? new Date(campaign.eventDate).toLocaleDateString("en-US", {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })
                  : t("campaignDetail.dateTbd")}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  marginBottom: 4,
                }}
              >
                <Feather name="map-pin" size={14} color={colors.primary} />
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_400Regular",
                  }}
                >
                  {t("locationLabel")}
                </Text>
              </View>
              <Text
                style={{
                  fontSize: 14,
                  color: colors.foreground,
                  fontFamily: "Inter_600SemiBold",
                }}
              >
                {campaign.location?.address || campaign.location?.district}
              </Text>
            </View>
          </View>
          {campaign.location?.lat && campaign.location?.lng ? (
            <MapPicker
              latitude={campaign.location?.lat}
              longitude={campaign.location?.lng}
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
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 10,
            }}
          >
            <Text
              style={{
                fontSize: 14,
                fontWeight: "600",
                color: colors.foreground,
                fontFamily: "Inter_600SemiBold",
              }}
            >
              {t("campaignDetail.volunteers")}
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: spotsLeft > 0 ? colors.success : colors.destructive,
                fontFamily: "Inter_600SemiBold",
              }}
            >
              {maxVolunteers > 0
                ? spotsLeft > 0
                  ? t("campaignDetail.spotsLeft", { count: spotsLeft })
                  : t("campaignDetail.full")
                : t("campaignDetail.open")}
            </Text>
          </View>
          <View
            style={{
              height: 8,
              borderRadius: 4,
              backgroundColor: colors.muted,
              marginBottom: 6,
            }}
          >
            <View
              style={{
                height: 8,
                borderRadius: 4,
                backgroundColor: colors.primary,
                width: `${Math.min(pct, 100)}%`,
              }}
            />
          </View>
          <Pressable onPress={() => setShowParticipants(true)}>
            <Text
              style={{
                fontSize: 12,
                color: colors.primary,
                fontFamily: "Inter_600SemiBold",
                textDecorationLine: "underline",
              }}
            >
              {maxVolunteers > 0
                ? t("campaignDetail.registered", { count: registeredCount, max: maxVolunteers })
                : t("campaignDetail.participantsRegistered", { count: registeredCount })}
            </Text>
          </Pressable>
        </Card>

        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 20,
          }}
        >
          {(campaign.tags ?? []).map((tag) => (
            <Badge key={tag} label={tag} variant="default" />
          ))}
        </View>

        {spotsLeft > 0 && (
          <Button
            title={hasJoined ? t("campaignDetail.alreadyJoined") : t("campaignDetail.join")}
            onPress={handleJoin}
            fullWidth
            size="lg"
            loading={isJoining}
            disabled={hasJoined}
            icon={<Feather name="check-circle" size={16} color="#fff" />}
          />
        )}
      </ScrollView>

      <ThemedModal
        visible={joined}
        title={t("campaignDetail.joinedTitle")}
        message={t("campaignDetail.joinedDesc", { title: campaign.title })}
        type="success"
        onClose={() => setJoined(false)}
      />

      <CampaignParticipantsModal
        visible={showParticipants}
        campaignId={campaign.id}
        onClose={() => setShowParticipants(false)}
      />
    </View>
  );
}
