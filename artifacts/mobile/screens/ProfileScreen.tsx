import Feather from "@expo/vector-icons/Feather";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar, Badge, Button, Card, Divider } from "@/components/UI";
import ThemedModal from "@/components/ThemedModal";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useTheme } from "@/context/ThemeContext";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";
import { uploadAvatar } from "@/lib/api";

function SectionTitle({ title, icon }: { title: string; icon: string }) {
  const colors = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 10,
        marginTop: 4,
      }}
    >
      <View
        style={{
          backgroundColor: colors.primary + "15",
          borderRadius: 8,
          padding: 6,
        }}
      >
        <Feather name={icon as any} size={14} color={colors.primary} />
      </View>
      <Text
        style={{
          fontSize: 14,
          fontWeight: "700",
          color: colors.mutedForeground,
          fontFamily: "Inter_700Bold",
          letterSpacing: 0.3,
        }}
      >
        {title}
      </Text>
    </View>
  );
}

function ActionRow({
  icon,
  label,
  description,
  onPress,
  iconColor,
  rightLabel,
  destructive,
}: {
  icon: string;
  label: string;
  description?: string;
  onPress: () => void;
  iconColor?: string;
  rightLabel?: string;
  destructive?: boolean;
}) {
  const colors = useColors();
  const c = iconColor ?? colors.mutedForeground;
  const labelColor = destructive ? colors.destructive : colors.foreground;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 12,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          backgroundColor: c + "18",
          borderRadius: 10,
          padding: 8,
          marginRight: 12,
        }}
      >
        <Feather name={icon as any} size={16} color={c} />
      </View>
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontSize: 14,
            fontWeight: "500",
            color: labelColor,
            fontFamily: "Inter_500Medium",
          }}
        >
          {label}
        </Text>
        {description && (
          <Text
            style={{
              fontSize: 13,
              color: colors.mutedForeground,
              fontFamily: "Inter_400Regular",
              marginTop: 2,
            }}
          >
            {description}
          </Text>
        )}
      </View>
      {rightLabel ? (
        <Text
          style={{
            fontSize: 13,
            color: colors.mutedForeground,
            fontFamily: "Inter_400Regular",
          }}
        >
          {rightLabel}
        </Text>
      ) : (
        <Feather
          name="chevron-right"
          size={16}
          color={colors.mutedForeground}
        />
      )}
    </Pressable>
  );
}

function EditField({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "phone-pad" | "email-address";
}) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      <Text
        style={{
          fontSize: 13,
          fontWeight: "600",
          color: colors.mutedForeground,
          fontFamily: "Inter_600SemiBold",
          marginBottom: 6,
          letterSpacing: 0.3,
        }}
      >
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder ?? label}
        placeholderTextColor={colors.mutedForeground}
        keyboardType={keyboardType ?? "default"}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          backgroundColor: colors.background,
          borderWidth: 1.5,
          borderColor: focused ? colors.primary : colors.border,
          borderRadius: 10,
          paddingHorizontal: 14,
          paddingVertical: 11,
          fontSize: 15,
          color: colors.foreground,
          fontFamily: "Inter_400Regular",
        }}
      />
    </View>
  );
}

function SaveFeedback({ visible }: { visible: boolean }) {
  const colors = useColors();
  const { t } = useLanguage();
  if (!visible) return null;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: colors.success + "15",
        borderRadius: 10,
        padding: 10,
        marginBottom: 12,
      }}
    >
      <Feather name="check-circle" size={15} color={colors.success} />
      <Text
        style={{
          fontSize: 13,
          color: colors.success,
          fontFamily: "Inter_600SemiBold",
        }}
      >
        {t("changesSavedSuccess")}
      </Text>
    </View>
  );
}

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout, updateUser, changePassword } = useAuth();
  const { requests } = useData();
  const { theme, setTheme } = useTheme();
  const { t, language, setLanguage } = useLanguage();

  const finishedCount = requests.filter(
    (r) => r.assignedVolunteerId === user?.id && r.status === "FINISHED",
  ).length;

  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  // Edit profile
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState(user?.name ?? "");
  const [editEmail, setEditEmail] = useState(user?.email ?? "");
  const [editPhone, setEditPhone] = useState(user?.phone ?? "");
  const [editDistrict, setEditDistrict] = useState(
    user?.location?.district ?? "",
  );
  const [editAddress, setEditAddress] = useState(user?.location?.address ?? "");
  const [editSkills, setEditSkills] = useState(user?.skills?.join(", ") ?? "");

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [accountInfoOpen, setAccountInfoOpen] = useState(false);

  // Security
  const [securityOpen, setSecurityOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState(false);
  const [changingPw, setChangingPw] = useState(false);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  // Sign out
  const [signingOut, setSigningOut] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);

  if (!user) return null;

  const memberSince = new Date(user.createdAt).toLocaleDateString(
    language === "ne" ? "ne-NP" : "en-US",
    { month: "long", year: "numeric" },
  );

  // Role-specific stats
  const myRequests = requests.filter((r) => r.citizenId === user.id);

  const getHeaderColors = (): [string, string] => {
    return [colors.primary, colors.primary + "CC"];
  };

  const getRoleBadge = () => {
    if (user.role === "volunteer")
      return { label: t("volunteer"), variant: "overlay" as const };
    return { label: t("citizen"), variant: "overlay" as const };
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert(t("validationError"), t("nameNotEmpty"));
      return;
    }
    setSaving(true);
    try {
      await updateUser({
        name: editName.trim(),
        email: editEmail.trim() || undefined,
        phone: editPhone.trim() || undefined,
        location: {
          lat: user.location?.lat ?? 0,
          lng: user.location?.lng ?? 0,
          district: editDistrict.trim(),
          address: editAddress.trim(),
        },
        ...(user.role === "volunteer"
          ? {
              skills: editSkills
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            }
          : {}),
      });
      setSaveSuccess(true);
      setEditOpen(false);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (e) {
      Alert.alert(
        t("error"),
        language === "ne"
          ? "बचत गर्न असफल भयो। कृपया पुन: प्रयास गर्नुहोस्।"
          : "Failed to save. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    setPwError("");
    if (!currentPw || !newPw || !confirmPw) {
      setPwError(
        language === "ne"
          ? "सबै क्षेत्रहरू आवश्यक छन्।"
          : "All fields are required.",
      );
      return;
    }
    if (newPw !== confirmPw) {
      setPwError(
        language === "ne"
          ? "नयाँ पासवर्डहरू मिलेनन्।"
          : "New passwords do not match.",
      );
      return;
    }
    if (newPw.length < 6) {
      setPwError(
        language === "ne"
          ? "पासवर्ड कम्तिमा ६ अक्षरको हुनुपर्छ।"
          : "Password must be at least 6 characters.",
      );
      return;
    }
    if (newPw === currentPw) {
      setPwError(
        language === "ne"
          ? "नयाँ पासवर्ड हालको भन्दा फरक हुनुपर्छ।"
          : "New password must differ from current.",
      );
      return;
    }
    setChangingPw(true);
    try {
      await changePassword(currentPw, newPw);
      setPwSuccess(true);
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      setTimeout(() => {
        setPwSuccess(false);
        setSecurityOpen(false);
      }, 2500);
    } catch (e: any) {
      setPwError(
        e.message ??
          (language === "ne"
            ? "पासवर्ड परिवर्तन गर्न असफल भयो।"
            : "Failed to change password."),
      );
    } finally {
      setChangingPw(false);
    }
  };

  const handleChangePhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        language === "ne" ? "अनुमति आवश्यक छ" : "Permission needed",
        language === "ne"
          ? "आफ्नो अवतार परिवर्तन गर्न आफ्नो फोटो लाइब्रेरी पहुँच अनुमति दिनुहोस्।"
          : "Allow access to your photo library to change your avatar.",
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const uri = result.assets[0].uri;
    try {
      const avatarUrl = await uploadAvatar(uri);
      if (avatarUrl) {
        await updateUser({ avatar: avatarUrl });
      }
    } catch {
      Alert.alert(
        language === "ne" ? "अपलोड असफल भयो" : "Upload failed",
        language === "ne"
          ? "छवि अपलोड गर्न सकिएन। पछि फेरि प्रयास गर्नुहोस्।"
          : "Could not upload the image. Try again later.",
      );
    }
  };

  const handleSignOut = () => {
    setSignOutOpen(true);
  };

  const confirmSignOut = async () => {
    setSignOutOpen(false);
    setSigningOut(true);
    try {
      await logout();
      router.replace("/login");
    } catch {
      // Sign out is best-effort; still navigate back to the login screen.
      router.replace("/login");
    }
  };

  const handleDeleteAccount = () => {
    if (Platform.OS === "web") {
      const ok = window.confirm(
        language === "ne"
          ? "आफ्नो खाता र सबै डाटा स्थायी रूपमा मेटाउन, support@localaid.np मा सम्पर्क गर्नुहोस्।\n\nअहिले आफ्नो इमेल क्लाइन्ट खोल्नुहोस्?"
          : "To permanently delete your account and all data, contact support@localaid.np.\n\nOpen your email client now?",
      );
      if (ok) {
        // On web, open mail client
        try {
          (window as any).location.href =
            "mailto:support@localaid.np?subject=Account%20Deletion%20Request";
        } catch {}
      }
    } else {
      Alert.alert(t("deleteAccount"), t("deleteAccountConfirm"), [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("contactSupport"),
          onPress: () => Alert.alert(t("support"), t("supportEmailHours")),
        },
      ]);
    }
  };

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{
        paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 110,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Hero Header ── */}
      <LinearGradient
        colors={getHeaderColors()}
        style={{
          paddingTop: topPadding + 16,
          paddingBottom: 64,
          alignItems: "center",
          paddingHorizontal: 20,
        }}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={{ position: "relative", marginBottom: 14 }}>
          <Avatar
            name={user.name}
            size={84}
            role={user.role}
            uri={user.avatar}
          />
          <Pressable
            onPress={() => {
              setEditOpen(true);
              setEditName(user.name);
              setEditEmail(user.email);
              setEditPhone(user.phone ?? "");
              setEditDistrict(user.location?.district ?? "");
              setEditAddress(user.location?.address ?? "");
              setEditSkills(user.skills?.join(", ") ?? "");
            }}
            style={{
              position: "absolute",
              bottom: -2,
              right: -2,
              backgroundColor: colors.card,
              borderRadius: 14,
              padding: 6,
              shadowColor: "#000",
              shadowOpacity: 0.15,
              shadowRadius: 4,
              elevation: 4,
            }}
          >
            <Feather name="edit-2" size={14} color={colors.primary} />
          </Pressable>
        </View>
        <Text
          style={{
            fontSize: 22,
            fontWeight: "700",
            color: colors.primaryForeground,
            fontFamily: "Inter_700Bold",
          }}
        >
          {user.name}
        </Text>
        <Text
          style={{
            fontSize: 13,
            color: colors.primaryForeground + "C0",
            fontFamily: "Inter_400Regular",
            marginBottom: 10,
          }}
        >
          {user.email}
        </Text>
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          <Badge
            label={getRoleBadge().label}
            variant={getRoleBadge().variant}
            size="md"
          />
          {user.isVerified && (
            <Badge label={t("verified") + " ✓"} variant="overlay" size="md" />
          )}
        </View>
        <Text
          style={{
            fontSize: 12,
            color: colors.primaryForeground + "99",
            fontFamily: "Inter_400Regular",
            marginTop: 10,
          }}
        >
          {t("memberSince")} {memberSince}
        </Text>
      </LinearGradient>

      <View style={{ marginTop: -40, paddingHorizontal: 16 }}>
        {/* ── Save success feedback ── */}
        <SaveFeedback visible={saveSuccess} />

        {/* ── Role Stats ── */}
        <Card
          style={{
            marginBottom: 16,
            flexDirection: "row",
            justifyContent: "space-around",
            paddingVertical: 18,
          }}
        >
          {user.role === "citizen" && (
            <>
              <View style={{ alignItems: "center" }}>
                <Text
                  style={{
                    fontSize: 26,
                    fontWeight: "700",
                    color: colors.foreground,
                    fontFamily: "Inter_700Bold",
                  }}
                >
                  {myRequests.length}
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_500Medium",
                  }}
                >
                  {t("requests")}
                </Text>
              </View>
              <Divider
                style={{ width: 1, height: "100%", marginHorizontal: 0 }}
              />
              <View style={{ alignItems: "center" }}>
                <Text
                  style={{
                    fontSize: 26,
                    fontWeight: "700",
                    color: colors.success,
                    fontFamily: "Inter_700Bold",
                  }}
                >
                  {myRequests.filter((r) => r.status === "completed").length}
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_500Medium",
                  }}
                >
                  {t("resolved")}
                </Text>
              </View>
              <Divider
                style={{ width: 1, height: "100%", marginHorizontal: 0 }}
              />
              <View style={{ alignItems: "center" }}>
                <Text
                  style={{
                    fontSize: 26,
                    fontWeight: "700",
                    color: colors.accent,
                    fontFamily: "Inter_700Bold",
                  }}
                >
                  {
                    myRequests.filter(
                      (r) => !["completed", "cancelled"].includes(r.status),
                    ).length
                  }
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_500Medium",
                  }}
                >
                  {t("active")}
                </Text>
              </View>
            </>
          )}
          {user.role === "volunteer" && (
            <>
              <View style={{ alignItems: "center" }}>
                <Text
                  style={{
                    fontSize: 26,
                    fontWeight: "700",
                    color: colors.foreground,
                    fontFamily: "Inter_700Bold",
                  }}
                >
                  {finishedCount}
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_500Medium",
                  }}
                >
                  {t("tasksDone")}
                </Text>
              </View>
              <Divider
                style={{ width: 1, height: "100%", marginHorizontal: 0 }}
              />
              <View style={{ alignItems: "center" }}>
                <Text
                  style={{
                    fontSize: 26,
                    fontWeight: "700",
                    color: colors.info,
                    fontFamily: "Inter_700Bold",
                  }}
                >
                  {user.totalHoursContributed ?? 0}h
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_500Medium",
                  }}
                >
                  {t("hoursGiven")}
                </Text>
              </View>
              <Divider
                style={{ width: 1, height: "100%", marginHorizontal: 0 }}
              />
              <View style={{ alignItems: "center" }}>
                <Text
                  style={{
                    fontSize: 26,
                    fontWeight: "700",
                    color: colors.warning,
                    fontFamily: "Inter_700Bold",
                  }}
                >
                  {user.rating?.toFixed(1) ?? "—"}
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.mutedForeground,
                    fontFamily: "Inter_500Medium",
                  }}
                >
                  {t("rating")}
                </Text>
              </View>
            </>
          )}
        </Card>

        {/* ── Edit Profile Panel ── */}
        {editOpen && (
          <Card
            style={{
              marginBottom: 16,
              borderColor: colors.primary + "30",
              borderWidth: 1,
              paddingTop: 16,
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
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "700",
                  color: colors.foreground,
                  fontFamily: "Inter_700Bold",
                }}
              >
                {t("editProfile")}
              </Text>
              <Pressable onPress={() => setEditOpen(false)}>
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <EditField
              label={t("fullName")}
              value={editName}
              onChange={setEditName}
              placeholder={t("fullName")}
            />
            <EditField
              label={t("email")}
              value={editEmail}
              onChange={setEditEmail}
              placeholder={t("email")}
              keyboardType="email-address"
            />
            <EditField
              label={t("phone")}
              value={editPhone}
              onChange={setEditPhone}
              placeholder="+977 98XXXXXXXX"
              keyboardType="phone-pad"
            />
            <EditField
              label={t("district")}
              value={editDistrict}
              onChange={setEditDistrict}
              placeholder={t("district")}
            />
            <EditField
              label={t("address")}
              value={editAddress}
              onChange={setEditAddress}
              placeholder={t("address")}
            />
            {user.role === "volunteer" && (
              <EditField
                label={t("skills")}
                value={editSkills}
                onChange={setEditSkills}
                placeholder="e.g. First Aid, Rescue"
              />
            )}
            <Pressable
              onPress={handleChangePhoto}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                marginBottom: 12,
              }}
            >
              <Feather name="camera" size={14} color={colors.primary} />
              <Text
                style={{
                  fontSize: 13,
                  color: colors.primary,
                  fontFamily: "Inter_600SemiBold",
                }}
              >
                {t("changePhoto")}
              </Text>
            </Pressable>
            <Text
              style={{
                fontSize: 13,
                color: colors.mutedForeground,
                fontFamily: "Inter_400Regular",
                marginBottom: 12,
                marginTop: 4,
              }}
            >
              {language === "ne"
                ? "राम्रो स्वयंसेवक मिलानको लागि अनुरोध सिर्जना गर्दा आफ्नो जिल्ला र ठेगाना थप्नुहोस्।"
                : "Add your district and address when creating requests for better volunteer matching."}
            </Text>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button
                title={t("cancel")}
                onPress={() => setEditOpen(false)}
                variant="outline"
                style={{ flex: 1 }}
              />
              <Button
                title={saving ? t("loading") : t("saveChanges")}
                onPress={handleSaveProfile}
                loading={saving}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        )}

        {/* ── Account Info (collapsible) ── */}
        <SectionTitle title={t("accountInfo")} icon="user" />
        <Card style={{ marginBottom: 16, paddingVertical: 4 }}>
          <Pressable
            onPress={() => setAccountInfoOpen(!accountInfoOpen)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingVertical: 12,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  backgroundColor: colors.muted,
                  borderRadius: 8,
                  padding: 7,
                }}
              >
                <Feather name="user" size={14} color={colors.mutedForeground} />
              </View>
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "500",
                  color: colors.foreground,
                  fontFamily: "Inter_500Medium",
                }}
              >
                {t("accountInfo")}
              </Text>
            </View>
            <Feather
              name={accountInfoOpen ? "chevron-up" : "chevron-down"}
              size={16}
              color={colors.mutedForeground}
            />
          </Pressable>

          {accountInfoOpen && (
            <View style={{ paddingBottom: 8 }}>
              <Divider />
              {[
                { label: t("email"), value: user.email, icon: "mail" },
                {
                  label: t("phone"),
                  value: user.phone ?? t("notSet"),
                  icon: "phone",
                },
                {
                  label: t("district"),
                  value: user.location?.district ?? t("notSet"),
                  icon: "map-pin",
                },
                {
                  label: t("address"),
                  value: user.location?.address ?? t("notSet"),
                  icon: "home",
                },
                { label: t("memberSince"), value: memberSince, icon: "calendar" },
                {
                  label: t("accountId"),
                  value: `#${user.id.slice(-6).toUpperCase()}`,
                  icon: "hash",
                },
              ].map((item, idx, arr) => (
                <View key={item.label}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingVertical: 11,
                    }}
                  >
                    <View
                      style={{
                        backgroundColor: colors.muted,
                        borderRadius: 8,
                        padding: 7,
                        marginRight: 12,
                      }}
                    >
                      <Feather
                        name={item.icon as any}
                        size={14}
                        color={colors.mutedForeground}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 12,
                          color: colors.mutedForeground,
                          fontFamily: "Inter_500Medium",
                          marginBottom: 2,
                          letterSpacing: 0.2,
                        }}
                      >
                        {item.label}
                      </Text>
                      <Text
                        style={{
                          fontSize: 15,
                          color: colors.foreground,
                          fontFamily: "Inter_600SemiBold",
                        }}
                      >
                        {item.value}
                      </Text>
                    </View>
                    {item.label !== t("memberSince") &&
                      item.label !== t("accountId") && (
                        <Pressable
                          onPress={() => {
                            setEditOpen(true);
                            setEditName(user.name);
                            setEditEmail(user.email);
                            setEditPhone(user.phone ?? "");
                            setEditDistrict(user.location?.district ?? "");
                            setEditAddress(user.location?.address ?? "");
                            setEditSkills(user.skills?.join(", ") ?? "");
                          }}
                        >
                          <Feather
                            name="edit-2"
                            size={14}
                            color={colors.primary}
                          />
                        </Pressable>
                      )}
                  </View>
                  {idx < arr.length - 1 && <Divider />}
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* ── Volunteer-specific: Skills ── */}
        {user.role === "volunteer" && (user.skills?.length ?? 0) > 0 && (
          <>
            <SectionTitle title={t("skillsExpertise")} icon="award" />
            <Card style={{ marginBottom: 16 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {user.skills?.map((skill) => (
                  <View
                    key={skill}
                    style={{
                      backgroundColor: colors.info + "15",
                      borderRadius: 100,
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        color: colors.info,
                        fontFamily: "Inter_500Medium",
                      }}
                    >
                      {skill}
                    </Text>
                  </View>
                ))}
              </View>
              <Pressable
                onPress={() =>
                  Alert.alert(t("skills"), t("contactNGOUpdateSkills"))
                }
                style={{
                  marginTop: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Feather name="plus-circle" size={14} color={colors.primary} />
                <Text
                  style={{
                    fontSize: 13,
                    color: colors.primary,
                    fontFamily: "Inter_500Medium",
                  }}
                >
                  {t("requestSkillUpdate")}
                </Text>
              </Pressable>
            </Card>
          </>
        )}

        {/* ── Security ── */}
        <SectionTitle title={t("security")} icon="shield" />
        <Card style={{ marginBottom: 16, paddingVertical: 4 }}>
          <Pressable
            onPress={() => {
              setSecurityOpen(!securityOpen);
              setPwError("");
              setPwSuccess(false);
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingVertical: 4,
            }}
          >
            <View
              style={{
                backgroundColor: colors.warning + "15",
                borderRadius: 10,
                padding: 8,
                marginRight: 12,
              }}
            >
              <Feather name="lock" size={16} color={colors.warning} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "500",
                  color: colors.foreground,
                  fontFamily: "Inter_500Medium",
                }}
              >
                {t("changePassword")}
              </Text>
              <Text
                style={{
                  fontSize: 13,
                  color: colors.mutedForeground,
                  fontFamily: "Inter_400Regular",
                  marginTop: 1,
                }}
              >
                {t("changePasswordDesc")}
              </Text>
            </View>
            <Feather
              name={securityOpen ? "chevron-up" : "chevron-down"}
              size={16}
              color={colors.mutedForeground}
            />
          </Pressable>

          {securityOpen && (
            <View
              style={{
                marginTop: 16,
                paddingTop: 16,
                borderTopWidth: 1,
                borderTopColor: colors.border,
              }}
            >
              {pwSuccess && (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    backgroundColor: colors.success + "15",
                    borderRadius: 10,
                    padding: 10,
                    marginBottom: 14,
                  }}
                >
                  <Feather
                    name="check-circle"
                    size={15}
                    color={colors.success}
                  />
                  <Text
                    style={{
                      fontSize: 13,
                      color: colors.success,
                      fontFamily: "Inter_600SemiBold",
                    }}
                  >
                    {language === "ne"
                      ? "पासवर्ड सफलतापूर्वक परिवर्तन भयो!"
                      : "Password changed successfully!"}
                  </Text>
                </View>
              )}
              {pwError !== "" && (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    backgroundColor: colors.destructive + "15",
                    borderRadius: 10,
                    padding: 10,
                    marginBottom: 14,
                  }}
                >
                  <Feather
                    name="alert-circle"
                    size={15}
                    color={colors.destructive}
                  />
                  <Text
                    style={{
                      fontSize: 13,
                      color: colors.destructive,
                      fontFamily: "Inter_400Regular",
                      flex: 1,
                    }}
                  >
                    {pwError}
                  </Text>
                </View>
              )}
              <View style={{ marginBottom: 12 }}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "600",
                    color: colors.mutedForeground,
                    fontFamily: "Inter_600SemiBold",
                    marginBottom: 6,
                    letterSpacing: 0.3,
                  }}
                >
                  {t("currentPassword")}
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    borderWidth: 1.5,
                    borderColor: colors.border,
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 11,
                    backgroundColor: colors.background,
                  }}
                >
                  <TextInput
                    value={currentPw}
                    onChangeText={setCurrentPw}
                    secureTextEntry={!showCurrentPw}
                    placeholder={t("currentPassword")}
                    placeholderTextColor={colors.mutedForeground}
                    style={{
                      flex: 1,
                      fontSize: 15,
                      color: colors.foreground,
                      fontFamily: "Inter_400Regular",
                    }}
                  />
                  <Pressable onPress={() => setShowCurrentPw(!showCurrentPw)}>
                    <Feather
                      name={showCurrentPw ? "eye-off" : "eye"}
                      size={16}
                      color={colors.mutedForeground}
                    />
                  </Pressable>
                </View>
              </View>
              <View style={{ marginBottom: 12 }}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "600",
                    color: colors.mutedForeground,
                    fontFamily: "Inter_600SemiBold",
                    marginBottom: 6,
                    letterSpacing: 0.3,
                  }}
                >
                  {t("newPassword")}
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    borderWidth: 1.5,
                    borderColor: colors.border,
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 11,
                    backgroundColor: colors.background,
                  }}
                >
                  <TextInput
                    value={newPw}
                    onChangeText={setNewPw}
                    secureTextEntry={!showNewPw}
                    placeholder={
                      language === "ne" ? "कम्तिमा ६ अक्षर" : "Min 6 characters"
                    }
                    placeholderTextColor={colors.mutedForeground}
                    style={{
                      flex: 1,
                      fontSize: 15,
                      color: colors.foreground,
                      fontFamily: "Inter_400Regular",
                    }}
                  />
                  <Pressable onPress={() => setShowNewPw(!showNewPw)}>
                    <Feather
                      name={showNewPw ? "eye-off" : "eye"}
                      size={16}
                      color={colors.mutedForeground}
                    />
                  </Pressable>
                </View>
              </View>
              <View style={{ marginBottom: 16 }}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "600",
                    color: colors.mutedForeground,
                    fontFamily: "Inter_600SemiBold",
                    marginBottom: 6,
                    letterSpacing: 0.3,
                  }}
                >
                  {t("confirmNewPassword")}
                </Text>
                <TextInput
                  value={confirmPw}
                  onChangeText={setConfirmPw}
                  secureTextEntry
                  placeholder={t("confirmNewPassword")}
                  placeholderTextColor={colors.mutedForeground}
                  style={{
                    borderWidth: 1.5,
                    borderColor:
                      confirmPw && confirmPw !== newPw
                        ? colors.destructive
                        : colors.border,
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 11,
                    fontSize: 15,
                    color: colors.foreground,
                    fontFamily: "Inter_400Regular",
                    backgroundColor: colors.background,
                  }}
                />
                {confirmPw.length > 0 && confirmPw === newPw && (
                  <Text
                    style={{
                      fontSize: 13,
                      color: colors.success,
                      fontFamily: "Inter_400Regular",
                      marginTop: 4,
                    }}
                  >
                    {language === "ne"
                      ? "✓ पासवर्डहरू मिलेका छन्"
                      : "✓ Passwords match"}
                  </Text>
                )}
              </View>
              <Button
                title={changingPw ? t("loading") : t("updatePassword")}
                onPress={handleChangePassword}
                loading={changingPw}
                fullWidth
                icon={
                  <Feather
                    name="lock"
                    size={15}
                    color={colors.primaryForeground}
                  />
                }
              />
            </View>
          )}

          {!securityOpen && <Divider style={{ marginVertical: 4 }} />}
          {securityOpen && <View style={{ height: 12 }} />}
          <ActionRow
            icon="smartphone"
            label={t("twoFactorAuth")}
            description={t("twoFactorAuthDesc")}
            onPress={() =>
              Alert.alert(t("twoFactorAuth"), t("twoFactorNextRelease"))
            }
            iconColor={colors.success}
          />
          <Divider style={{ marginVertical: 4 }} />
          <ActionRow
            icon="log-out"
            label={t("signOutAll")}
            description={t("signOutAllDesc")}
            onPress={() => {
              if (Platform.OS === "web") {
                window.alert(t("allSessionsTerminated"));
              } else {
                Alert.alert(t("signOutAll"), t("allSessionsTerminated"));
              }
            }}
            iconColor={colors.destructive}
          />
        </Card>

        {/* ── App Preferences ── */}
        <SectionTitle title={t("appPreferences")} icon="settings" />
        <Card style={{ marginBottom: 16, paddingVertical: 4 }}>
          <ActionRow
            icon="help-circle"
            label={t("helpSupport")}
            description={t("helpSupportDesc")}
            onPress={() => Alert.alert(t("support"), t("supportHotlineHours"))}
          />
          <Divider />
          <ActionRow
            icon="star"
            label={t("rateLocalAid")}
            description={t("rateLocalAidDesc")}
            onPress={() => Alert.alert(t("rateUs"), t("thankYouRate"))}
          />
          <Divider />
          <ActionRow
            icon="info"
            label={t("appVersion")}
            onPress={() => {}}
            rightLabel="1.0.0 (beta)"
          />
        </Card>

        {/* ── Account / Danger Zone ── */}
        <SectionTitle title={t("dangerZone")} icon="alert-triangle" />
        <Card
          style={{
            marginBottom: 16,
            borderColor: colors.destructive + "20",
            borderWidth: 1,
            paddingVertical: 4,
          }}
        >
          <ActionRow
            icon="trash-2"
            label={t("deleteAccount")}
            description={t("deleteAccountDesc")}
            onPress={handleDeleteAccount}
            iconColor={colors.destructive}
            destructive
          />
        </Card>

        {/* ── Single Sign Out Button ── */}
        <Button
          title={
            signingOut
              ? language === "ne"
                ? "साइन आउट हुँदैछ..."
                : "Signing out…"
              : t("signOut")
          }
          onPress={handleSignOut}
          loading={signingOut}
          variant="destructive"
          fullWidth
          size="lg"
          icon={
            <Feather
              name="log-out"
              size={16}
              color={colors.destructiveForeground}
            />
          }
          style={{ marginBottom: 8 }}
        />
      </View>
      </ScrollView>

      <ThemedModal
        visible={signOutOpen}
        title={t("signOut")}
        message={t("areYouSureSignOut")}
        type="warning"
        onClose={() => setSignOutOpen(false)}
        actions={[
          {
            label: t("cancel"),
            variant: "secondary",
            onPress: () => setSignOutOpen(false),
          },
          {
            label: t("signOut"),
            variant: "destructive",
            onPress: confirmSignOut,
          },
        ]}
      />
    </>
  );
}
