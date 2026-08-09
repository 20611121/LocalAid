import Feather from "@expo/vector-icons/Feather";
import { useRouter, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, TagChip, UrgencyBar } from "@/components/UI";
import MapPicker from "@/components/MapPicker";
import ThemedModal, { ModalType } from "@/components/ThemedModal";
import { useAuth } from "@/context/AuthContext";
import { useData, RequestCategory } from "@/context/DataContext";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";

const CATEGORIES: { value: RequestCategory; label: string; icon: string }[] = [
  { value: "elderly_care", label: "Elderly Care", icon: "heart" },
  { value: "emergency", label: "Emergency", icon: "alert-triangle" },
  { value: "blood_donation", label: "Blood Donation", icon: "droplet" },
  { value: "food", label: "Food", icon: "coffee" },
  { value: "medical", label: "Medical", icon: "activity" },
  { value: "shelter", label: "Shelter", icon: "home" },
  { value: "education", label: "Education", icon: "book" },
  { value: "welfare", label: "Welfare", icon: "package" },
  { value: "other", label: "Other", icon: "help-circle" },
];

const URGENCY_LABELS = ["", "Minimal", "Low", "Medium", "High", "Critical"];

const DISTRICTS = [
  "Kathmandu",
  "Lalitpur",
  "Bhaktapur",
  "Kaski",
  "Chitwan",
  "Other",
];

export default function NewRequestScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { addRequest } = useData();
  const { t } = useLanguage();
  const routeParams = useLocalSearchParams<{ category?: string }>();

  const [step, setStep] = useState(1);
  const [description, setDescription] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<RequestCategory | null>(
    (routeParams.category as RequestCategory) || null,
  );
  const [urgency, setUrgency] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [district, setDistrict] = useState("Kathmandu");
  const [lat, setLat] = useState<number>(27.7172);
  const [lng, setLng] = useState<number>(85.324);
  const [submitting, setSubmitting] = useState(false);
  const [modalConfig, setModalConfig] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: ModalType;
  }>({ visible: false, title: "", message: "", type: "error" });

  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  const showError = (message: string) => {
    setModalConfig({ visible: true, title: t("error"), message, type: "error" });
  };

  const handleNext = () => {
    if (step === 1) {
      if (!description.trim()) {
        showError(t("errorDescribeNeed"));
        return;
      }
      if (!category) {
        showError(t("errorSelectCategory"));
        return;
      }
      if (!title.trim()) {
        showError(t("errorProvideTitle"));
        return;
      }
    }
    if (step === 2) {
      if (!district.trim()) {
        showError(t("errorSelectDistrict"));
        return;
      }
    }
    if (step < 3) setStep((s) => (s + 1) as any);
  };

  const handleSubmit = async () => {
    if (!user?.id || !user?.name) {
      showError(t("mustBeLoggedIn"));
      return;
    }
    setSubmitting(true);
    try {
      await addRequest({
        citizenId: user.id,
        citizenName: user.name,
        title,
        description,
        category: category ?? "other",
        urgency,
        status: "submitted",
        location: {
          address: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          district,
          lat,
          lng,
        },
        photos: [],
      });
      setModalConfig({
        visible: true,
        title: t("requestSubmittedTitle"),
        message: t("requestSubmittedMessage"),
        type: "success",
      });
    } catch (e: any) {
      setModalConfig({
        visible: true,
        title: t("couldNotSubmit"),
        message: e.message || t("tryAgainLater"),
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          paddingTop: topPadding + 12,
          paddingHorizontal: 20,
          paddingBottom: 12,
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
            marginBottom: 16,
          }}
        >
          <Pressable
            onPress={() =>
              step > 1 ? setStep((s) => (s - 1) as any) : router.back()
            }
          >
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </Pressable>
          <Text
            style={{
              fontSize: 17,
              fontWeight: "700",
              color: colors.foreground,
              fontFamily: "Inter_700Bold",
            }}
          >
            {step === 1
              ? t("describeNeed")
              : step === 2
                ? t("yourLocation")
                : t("reviewSubmit")}
          </Text>
          <View style={{ width: 22 }} />
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {[1, 2, 3].map((s) => (
            <View
              key={s}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 2,
                backgroundColor: s <= step ? colors.primary : colors.muted,
              }}
            />
          ))}
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {step === 1 && (
            <>
              <Text style={styles.sectionLabel(colors)}>
                {t("newRequest.categoryHeader")}
              </Text>
              <TextInput
                value={description}
                onChangeText={(v) => {
                  setDescription(v);
                  if (v.length > 20 && !title)
                    setTitle(v.split(".")[0].slice(0, 60));
                }}
                placeholder={t("describeSituation")}
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={5}
                style={[
                  styles.textarea,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                    color: colors.foreground,
                  },
                ]}
                textAlignVertical="top"
              />
              <Text
                style={{
                  fontSize: 11,
                  color: colors.mutedForeground,
                  textAlign: "right",
                  marginBottom: 20,
                  fontFamily: "Inter_400Regular",
                }}
              >
                {t("newRequest.charCount", { count: description.length })}
              </Text>

              <Text style={styles.sectionLabel(colors)}>{t("titleLabel")}</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder={t("describeSituation")}
                placeholderTextColor={colors.mutedForeground}
                style={[
                  styles.textInput,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                    color: colors.foreground,
                  },
                ]}
              />

              <Text style={[styles.sectionLabel(colors), { marginTop: 20 }]}>
                {t("categoryLabel")}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 20,
                }}
              >
                {CATEGORIES.map((cat) => (
                  <Pressable
                    key={cat.value}
                    onPress={() => setCategory(cat.value)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 100,
                      backgroundColor:
                        category === cat.value ? colors.primary : colors.muted,
                      borderWidth: 1,
                      borderColor:
                        category === cat.value ? colors.primary : colors.border,
                    }}
                  >
                    <Feather
                      name={cat.icon as any}
                      size={13}
                      color={
                        category === cat.value
                          ? colors.primaryForeground
                          : colors.mutedForeground
                      }
                    />
                    <Text
                      style={{
                        fontSize: 13,
                        color:
                          category === cat.value
                            ? colors.primaryForeground
                            : colors.mutedForeground,
                        fontFamily: "Inter_500Medium",
                      }}
                    >
                      {t(cat.value)}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.sectionLabel(colors)}>
                {t("urgencyLevel")}
              </Text>
              <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
                {([1, 2, 3, 4, 5] as const).map((u) => (
                  <Pressable
                    key={u}
                    onPress={() => setUrgency(u)}
                    style={{
                      flex: 1,
                      height: 36,
                      borderRadius: 8,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor:
                        urgency >= u ? colors.accent : colors.muted,
                      opacity: urgency >= u ? 1 : 0.3,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "700",
                        color:
                          urgency >= u
                            ? colors.accentForeground
                            : colors.mutedForeground,
                        fontFamily: "Inter_700Bold",
                      }}
                    >
                      {u}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text
                style={{
                  fontSize: 12,
                  color: colors.mutedForeground,
                  fontFamily: "Inter_400Regular",
                  marginBottom: 4,
                }}
              >
                {t("newRequest.selected")}
                <Text
                  style={{
                    fontFamily: "Inter_600SemiBold",
                    color: colors.accent,
                  }}
                >
                  {t(["", "urgency.minimal", "urgency.low", "urgency.medium", "urgency.high", "urgency.critical"][urgency])}
                </Text>
              </Text>
              {urgency === 5 && (
                <View
                  style={{
                    backgroundColor: colors.destructive + "15",
                    borderRadius: 10,
                    padding: 10,
                    flexDirection: "row",
                    gap: 8,
                    alignItems: "center",
                    marginTop: 8,
                  }}
                >
                  <Feather
                    name="alert-triangle"
                    size={14}
                    color={colors.destructive}
                  />
                  <Text
                    style={{
                      fontSize: 12,
                      color: colors.destructive,
                      fontFamily: "Inter_500Medium",
                      flex: 1,
                    }}
                  >
                    {t("newRequest.criticalWarning")}
                  </Text>
                </View>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.sectionLabel(colors)}>{t("dropPin")}</Text>
              <MapPicker
                latitude={lat}
                longitude={lng}
                onLocationChange={(latitude, longitude) => {
                  setLat(latitude);
                  setLng(longitude);
                }}
              />
              <View
                style={{
                  marginBottom: 16,
                  backgroundColor: colors.muted,
                  borderRadius: 10,
                  padding: 10,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Feather name="map-pin" size={14} color={colors.primary} />
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_400Regular",
                    flex: 1,
                  }}
                >
                  {t("dragPin")} Coordinates: {lat.toFixed(4)}, {lng.toFixed(4)}
                </Text>
              </View>

              <Text style={styles.sectionLabel(colors)}>
                {t("districtLabel")}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {DISTRICTS.map((d) => (
                  <TagChip
                    key={d}
                    label={d}
                    selected={district === d}
                    onPress={() => setDistrict(d)}
                  />
                ))}
              </View>
            </>
          )}

          {step === 3 && (
            <>
              <Text style={styles.sectionLabel(colors)}>
                {t("reviewYourRequest")}
              </Text>
              {[
                { label: t("titleLabel"), value: title },
                {
                  label: t("categoryLabel"),
                  value:
                    category ? t(category) : t("other"),
                },
                { label: t("districtLabel"), value: district },
                {
                  label: t("coordinates"),
                  value: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
                },
              ].map(({ label, value }) => (
                <View
                  key={label}
                  style={{
                    backgroundColor: colors.card,
                    borderRadius: 12,
                    padding: 14,
                    marginBottom: 10,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      color: colors.mutedForeground,
                      fontFamily: "Inter_400Regular",
                      marginBottom: 2,
                    }}
                  >
                    {label}
                  </Text>
                  <Text
                    style={{
                      fontSize: 14,
                      color: colors.foreground,
                      fontFamily: "Inter_500Medium",
                    }}
                  >
                    {value}
                  </Text>
                </View>
              ))}

              <View
                style={{
                  backgroundColor: colors.card,
                  borderRadius: 12,
                  padding: 14,
                  marginBottom: 10,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_400Regular",
                    marginBottom: 6,
                  }}
                >
                  {t("urgencyLevel")}
                </Text>
                <UrgencyBar urgency={urgency} />
              </View>

              <View
                style={{
                  backgroundColor: colors.card,
                  borderRadius: 12,
                  padding: 14,
                  marginBottom: 20,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_400Regular",
                    marginBottom: 2,
                  }}
                >
                  {t("descriptionLabel")}
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    color: colors.foreground,
                    fontFamily: "Inter_400Regular",
                    lineHeight: 20,
                  }}
                >
                  {description}
                </Text>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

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
        <Button
          title={step < 3 ? t("continueLabel") : t("submitRequestLabel")}
          onPress={step < 3 ? handleNext : handleSubmit}
          loading={submitting}
          fullWidth
          size="lg"
          icon={
            step < 3 ? (
              <Feather
                name="arrow-right"
                size={16}
                color={colors.primaryForeground}
              />
            ) : (
              <Feather name="send" size={16} color={colors.primaryForeground} />
            )
          }
        />
      </View>
      <ThemedModal
        visible={modalConfig.visible}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        onClose={() => {
          setModalConfig((prev) => ({ ...prev, visible: false }));
          if (modalConfig.type === "success") {
            router.back();
          }
        }}
      />
    </View>
  );
}

const styles = {
  sectionLabel: (colors: any) =>
    ({
      fontSize: 14,
      fontWeight: "600",
      color: colors.foreground,
      fontFamily: "Inter_600SemiBold",
      marginBottom: 10,
    }) as const,
  textInput: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    marginBottom: 20,
  } as const,
  textarea: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    minHeight: 120,
    marginBottom: 4,
  } as const,
};
