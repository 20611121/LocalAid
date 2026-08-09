import Feather from "@expo/vector-icons/Feather";
import { LinearGradient } from "expo-linear-gradient";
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
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";

export default function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { login } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const { theme, setTheme } = useTheme();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [modalConfig, setModalConfig] = useState({
    visible: false,
    title: "",
    message: "",
    type: "error" as const,
  });

  const showError = (title: string, message: string) => {
    setModalConfig({ visible: true, title, message, type: "error" });
  };

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      showError(t("error"), t("loginError.enterCredentials"));
      return;
    }
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      router.replace("/(main)");
    } catch (e: any) {
      const msg = e?.message || "";

      // Handle offline mode - user-friendly message
      if (msg === "working_offline") {
        showError(
          t("loginError.offline"),
          t("loginError.offlineDesc"),
        );
        setLoading(false);
        return;
      }

      // All other errors - user-friendly messages only
      if (msg.includes("Invalid email or password")) {
        showError("Login Failed", t("loginError.invalid"));
      } else if (msg.includes("slow") || msg.includes("timed out")) {
        showError("Slow Connection", t("loginError.slow"));
      } else if (msg.includes("Mobile app is for")) {
        showError(t("loginError.restricted"), msg);
      } else {
        showError(t("loginError.connection"), t("loginError.connectionDesc"));
      }
    } finally {
      setLoading(false);
    }
  };

  const DEMO_ACCOUNTS = __DEV__
    ? [
        { label: t("citizen"), email: "citizen@localaid.com", color: colors.primary },
        { label: t("volunteer"), email: "volunteer@localaid.com", color: colors.info },
      ]
    : [];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LinearGradient
        colors={[colors.primary, colors.primary + "CC", colors.background]}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View
          style={{
            flexDirection: "row",
            justifyContent: "flex-end",
            alignItems: "center",
            width: "100%",
            paddingHorizontal: 20,
            marginBottom: 10,
          }}
        >
          <Pressable
            onPress={() => setTheme(theme === "dark" ? "light" : "dark")}
            style={{
              marginRight: 15,
              backgroundColor: colors.primaryForeground + "33",
              padding: 8,
              borderRadius: 20,
            }}
          >
            <Feather
              name={theme === "dark" ? "sun" : "moon"}
              size={18}
              color={colors.primaryForeground}
            />
          </Pressable>
          <Pressable
            onPress={() => setLanguage(language === "en" ? "ne" : "en")}
            style={{
              backgroundColor: colors.primaryForeground + "33",
              padding: 8,
              paddingHorizontal: 12,
              borderRadius: 20,
            }}
          >
            <Text
              style={{
                color: colors.primaryForeground,
                fontWeight: "bold",
                fontSize: 13,
              }}
            >
              {language === "en" ? "नेपाली" : "EN"}
            </Text>
          </Pressable>
        </View>

        <Image
          source={require("../assets/images/icon.png")}
          style={styles.logoImage}
          resizeMode="contain"
        />
        <Text style={[styles.logoText, { color: colors.primaryForeground }]}>
          LocalAid
        </Text>
        <Text
          style={[styles.tagline, { color: colors.primaryForeground + "AA" }]}
        >
          {t("login.tagline")}
        </Text>
        <Text
          style={[styles.tagline, { color: colors.primaryForeground + "CC", marginTop: 4 }]}
        >
          {t("joinLocalAid")}
        </Text>
      </LinearGradient>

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
          <Text style={[styles.title, { color: colors.foreground }]}>
            {t("welcomeBack")}
          </Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            {t("signInToAcc")}
          </Text>

          <View style={styles.form}>
            <View style={styles.inputWrapper}>
              <Text style={[styles.label, { color: colors.foreground }]}>
                {t("email")}
              </Text>
              <View
                style={[
                  styles.inputContainer,
                  {
                    backgroundColor: colors.card,
                    borderColor:
                      focusedField === "email" ? colors.primary : colors.border,
                  },
                ]}
              >
                <Feather
                  name="mail"
                  size={16}
                  color={colors.mutedForeground}
                  style={{ marginRight: 10 }}
                />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder={t("login.emailPlaceholder")}
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  style={[styles.input, { color: colors.foreground }]}
                />
              </View>
            </View>

            <View style={styles.inputWrapper}>
              <Text style={[styles.label, { color: colors.foreground }]}>
                {t("password")}
              </Text>
              <View
                style={[
                  styles.inputContainer,
                  {
                    backgroundColor: colors.card,
                    borderColor:
                      focusedField === "password"
                        ? colors.primary
                        : colors.border,
                  },
                ]}
              >
                <Feather
                  name="lock"
                  size={16}
                  color={colors.mutedForeground}
                  style={{ marginRight: 10 }}
                />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={colors.mutedForeground}
                  secureTextEntry={!showPassword}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  style={[styles.input, { color: colors.foreground, flex: 1 }]}
                />
                <Pressable onPress={() => setShowPassword(!showPassword)}>
                  <Feather
                    name={showPassword ? "eye-off" : "eye"}
                    size={16}
                    color={colors.mutedForeground}
                  />
                </Pressable>
              </View>
            </View>

            <Button
              title={t("signIn")}
              onPress={handleLogin}
              loading={loading}
              fullWidth
              size="lg"
              style={{ marginTop: 8 }}
            />
          </View>

          {DEMO_ACCOUNTS.length > 0 && (
            <View style={[styles.demoSection, { borderColor: colors.border }]}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 14,
                }}
              >
                <View
                  style={{ flex: 1, height: 1, backgroundColor: colors.border }}
                />
                <Text
                  style={{
                    color: colors.mutedForeground,
                    fontSize: 12,
                    fontFamily: "Inter_400Regular",
                  }}
                >
                  {t("demoAccounts")}
                </Text>
                <View
                  style={{ flex: 1, height: 1, backgroundColor: colors.border }}
                />
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {DEMO_ACCOUNTS.map((acc) => (
                  <Pressable
                    key={acc.email}
                    onPress={() => {
                      setEmail(acc.email);
                      setPassword("demo123");
                    }}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 100,
                      backgroundColor: acc.color + "15",
                      borderWidth: 1,
                      borderColor: acc.color + "40",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        color: acc.color,
                        fontFamily: "Inter_600SemiBold",
                      }}
                    >
                      {acc.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text
                style={{
                  fontSize: 11,
                  color: colors.mutedForeground,
                  textAlign: "center",
                  marginTop: 8,
                  fontFamily: "Inter_400Regular",
                }}
              >
                {t("tapRolePreFill")}
              </Text>
            </View>
          )}

          <View style={{ alignItems: "center", marginTop: 24 }}>
            <Pressable onPress={() => router.push("/register")}>
              <Text
                style={{
                  fontSize: 14,
                  color: colors.mutedForeground,
                  fontFamily: "Inter_400Regular",
                }}
              >
                {t("dontHaveAcc")}{" "}
                <Text
                  style={{
                    color: colors.primary,
                    fontFamily: "Inter_600SemiBold",
                  }}
                >
                  {t("signUp")}
                </Text>
              </Text>
            </Pressable>
          </View>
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
  header: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    alignItems: "center",
  },
  logoImage: {
    width: 72,
    height: 72,
    marginBottom: 12,
    borderRadius: 36,
  },
  logoText: {
    fontSize: 32,
    fontWeight: "700",
    color: "#fff",
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  tagline: {
    fontSize: 13,
    color: "rgba(255,255,255,0.8)",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
  },
  content: {
    padding: 24,
    paddingTop: 32,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    marginBottom: 28,
  },
  form: {
    gap: 16,
  },
  inputWrapper: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  demoSection: {
    marginTop: 32,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
  },
});
