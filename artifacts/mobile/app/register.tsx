import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Image,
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
import { Button } from "@/components/UI";
import ThemedModal from "@/components/ThemedModal";
import { UserRole, useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";

function validateEmail(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed) return "Email is required";
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) return "Please enter a valid email address";
  return null;
}

function validatePhone(phone: string): string | null {
  const trimmed = phone.trim();
  if (!trimmed) return "Phone number is required";
  const phoneRegex = /^\+?[\d]{7,15}$/;
  if (!phoneRegex.test(trimmed)) return "Please enter a valid phone number";
  return null;
}

function validatePassword(pw: string): string | null {
  if (!pw) return "Password is required";
  if (pw.length < 8) return "Password must be at least 8 characters";
  if (!/[A-Z]/.test(pw)) return "Password must contain at least one uppercase letter";
  if (!/[a-z]/.test(pw)) return "Password must contain at least one lowercase letter";
  if (!/[0-9]/.test(pw)) return "Password must contain at least one number";
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(pw)) return "Password must contain at least one special character";
  return null;
}

function validateName(name: string): string | null {
  if (!name.trim()) return "Full name is required";
  if (name.trim().length < 2) return "Name must be at least 2 characters";
  return null;
}

export default function RegisterScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { register } = useAuth();
  const { t } = useLanguage();

  const ROLES: {
    value: UserRole;
    labelKey: "citizen" | "volunteer";
    description: string;
    icon: string;
  }[] = [
    {
      value: "citizen",
      labelKey: "citizen",
      description: t("dontHaveAcc"),
      icon: "user",
    },
    {
      value: "volunteer",
      labelKey: "volunteer",
      description: t("signUp"),
      icon: "heart",
    },
  ];

  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [modalConfig, setModalConfig] = useState({
    visible: false,
    title: "",
    message: "",
    type: "error" as const,
  });

  const showError = (message: string) => {
    setModalConfig({ visible: true, title: "Error", message, type: "error" });
  };

  const handleNext = () => {
    const newErrors: Record<string, string> = {};
    const nameErr = validateName(name);
    const emailErr = validateEmail(email);
    const phoneErr = validatePhone(phone);
    const districtErr = !district.trim() ? "District is required" : null;
    const pwErr = validatePassword(password);

    if (nameErr) newErrors.name = nameErr;
    if (emailErr) newErrors.email = emailErr;
    if (phoneErr) newErrors.phone = phoneErr;
    if (districtErr) newErrors.district = districtErr;
    if (pwErr) newErrors.password = pwErr;

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;
    setStep(2);
  };

  const handleRegister = async () => {
    if (!selectedRole) {
      showError("Please select your role.");
      return;
    }
    setLoading(true);
    try {
      await register(
        name.trim(),
        email.trim().toLowerCase(),
        password,
        selectedRole,
        phone.trim(),
        district.trim(),
      );
      router.replace("/onboarding");
    } catch (e: any) {
      const msg = e?.message || "";
      if (msg === "working_offline") {
        setModalConfig({
          visible: true,
          title: "Working Offline",
          message: "Registration requires a connection to the server. Please check your internet and try again.",
          type: "error",
        });
      } else if (msg.includes("already exists") || msg.includes("already registered")) {
        setModalConfig({
          visible: true,
          title: "Account Exists",
          message: msg.includes("phone")
            ? "This phone number is already registered. Please use a different number."
            : "An account with this email already exists. Please try logging in instead.",
          type: "error",
        });
      } else {
        setModalConfig({
          visible: true,
          title: "Registration Failed",
          message: msg || "Could not complete registration. Please check your connection and try again.",
          type: "error",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const renderInput = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    opts: {
      key: string;
      placeholder: string;
      secure?: boolean;
      keyboardType?: any;
      autoCapitalize?: any;
    },
  ) => (
    <View style={{ gap: 6 }}>
      <Text
        style={{
          fontSize: 14,
          fontWeight: "600",
          color: colors.foreground,
          fontFamily: "Inter_600SemiBold",
        }}
      >
        {label}
      </Text>
      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor: colors.card,
            borderColor:
              errors[opts.key]
                ? "#EF4444"
                : focusedField === opts.key
                  ? colors.primary
                  : colors.border,
          },
        ]}
      >
        <TextInput
          value={value}
          onChangeText={(v) => {
            onChange(v);
            if (errors[opts.key]) {
              setErrors((prev) => {
                const next = { ...prev };
                delete next[opts.key];
                return next;
              });
            }
          }}
          placeholder={opts.placeholder}
          placeholderTextColor={colors.mutedForeground}
          secureTextEntry={opts.secure}
          keyboardType={opts.keyboardType}
          autoCapitalize={opts.autoCapitalize ?? "sentences"}
          onFocus={() => setFocusedField(opts.key)}
          onBlur={() => setFocusedField(null)}
          style={{
            flex: 1,
            fontSize: 15,
            color: colors.foreground,
            fontFamily: "Inter_400Regular",
          }}
        />
      </View>
      {errors[opts.key] ? (
        <Text
          style={{
            fontSize: 12,
            color: "#EF4444",
            fontFamily: "Inter_400Regular",
          }}
        >
          {errors[opts.key]}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <Pressable
          onPress={() => (step === 2 ? setStep(1) : router.back())}
          style={styles.backBtn}
        >
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <View style={styles.stepIndicator}>
          {[1, 2].map((s) => (
            <View
              key={s}
              style={[
                styles.stepDot,
                {
                  backgroundColor: s <= step ? colors.primary : colors.muted,
                  width: s === step ? 24 : 8,
                },
              ]}
            />
          ))}
        </View>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + 40 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {step === 1 ? (
            <>
              <View style={{ alignItems: "center", marginBottom: 8 }}>
                <Image
                  source={require("../assets/images/icon.png")}
                  style={{ width: 56, height: 56, borderRadius: 28 }}
                  resizeMode="contain"
                />
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: "700",
                    color: colors.primary,
                    fontFamily: "Inter_700Bold",
                    marginTop: 8,
                  }}
                >
                  LocalAid
                </Text>
              </View>
              <Text style={[styles.title, { color: colors.foreground }]}>
                {t("createAccount")}
              </Text>
              <Text
                style={[styles.subtitle, { color: colors.mutedForeground }]}
              >
                {t("joinLocalAid")}
              </Text>

              <View style={{ gap: 16, marginTop: 8 }}>
                {renderInput(t("fullName"), name, setName, {
                  key: "name",
                  placeholder: "Your Name",
                })}
                {renderInput(t("email"), email, setEmail, {
                  key: "email",
                  placeholder: "your@email.com",
                  keyboardType: "email-address",
                  autoCapitalize: "none",
                })}
                {renderInput(t("phone"), phone, setPhone, {
                  key: "phone",
                  placeholder: "+977XXXXXXXXX",
                  keyboardType: "phone-pad",
                  autoCapitalize: "none",
                })}
                {renderInput(t("district"), district, setDistrict, {
                  key: "district",
                  placeholder: "e.g. Kathmandu",
                  autoCapitalize: "words",
                })}
                {renderInput(t("password"), password, setPassword, {
                  key: "password",
                  placeholder: "Min. 8 characters",
                  secure: true,
                  autoCapitalize: "none",
                })}
              </View>

              <Button
                title={t("signIn")}
                onPress={handleNext}
                fullWidth
                size="lg"
                style={{ marginTop: 28 }}
                icon={<Feather name="arrow-right" size={16} color="#fff" />}
              />
            </>
          ) : (
            <>
              <Text style={[styles.title, { color: colors.foreground }]}>
                {t("selectRole")}
              </Text>
              <Text
                style={[styles.subtitle, { color: colors.mutedForeground }]}
              >
                {t("joinLocalAid")}
              </Text>

              <View style={{ gap: 12, marginTop: 8 }}>
                {ROLES.map((role) => (
                  <Pressable
                    key={role.value}
                    onPress={() => setSelectedRole(role.value)}
                    style={[
                      styles.roleCard,
                      {
                        backgroundColor: colors.card,
                        borderColor:
                          selectedRole === role.value
                            ? colors.primary
                            : colors.border,
                        borderWidth: selectedRole === role.value ? 2 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.roleIcon,
                        {
                          backgroundColor:
                            selectedRole === role.value
                              ? colors.primary + "20"
                              : colors.muted,
                        },
                      ]}
                    >
                      <Feather
                        name={role.icon as any}
                        size={22}
                        color={
                          selectedRole === role.value
                            ? colors.primary
                            : colors.mutedForeground
                        }
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 16,
                          fontWeight: "600",
                          color: colors.foreground,
                          fontFamily: "Inter_600SemiBold",
                        }}
                      >
                        {t(role.labelKey)}
                      </Text>
                      <Text
                        style={{
                          fontSize: 13,
                          color: colors.mutedForeground,
                          fontFamily: "Inter_400Regular",
                          marginTop: 2,
                        }}
                      >
                        {role.value === "citizen"
                          ? t("citizenDesc")
                          : t("volunteerDesc")}
                      </Text>
                    </View>
                    {selectedRole === role.value && (
                      <View
                        style={{
                          backgroundColor: colors.primary,
                          borderRadius: 12,
                          padding: 4,
                        }}
                      >
                        <Feather name="check" size={14} color="#fff" />
                      </View>
                    )}
                  </Pressable>
                ))}
              </View>

              <Button
                title={t("createAccount")}
                onPress={handleRegister}
                loading={loading}
                fullWidth
                size="lg"
                style={{ marginTop: 28 }}
              />
            </>
          )}

          <Pressable
            onPress={() => router.replace("/login")}
            style={{ marginTop: 24, alignItems: "center" }}
          >
            <Text
              style={{
                fontSize: 14,
                color: colors.mutedForeground,
                fontFamily: "Inter_400Regular",
              }}
            >
              {t("alreadyHaveAcc")}{" "}
              <Text
                style={{
                  color: colors.primary,
                  fontFamily: "Inter_600SemiBold",
                }}
              >
                {t("logIn")}
              </Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      <ThemedModal
        visible={modalConfig.visible}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        onClose={() => setModalConfig((prev) => ({ ...prev, visible: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  stepIndicator: { flexDirection: "row", gap: 6, alignItems: "center" },
  stepDot: { height: 8, borderRadius: 4 },
  content: { padding: 24, paddingTop: 12 },
  title: {
    fontSize: 26,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  subtitle: { fontSize: 15, fontFamily: "Inter_400Regular", marginBottom: 24 },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  roleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 14,
  },
  roleIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
