import Feather from "@expo/vector-icons/Feather";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";

export default function DashboardHeaderControls() {
  const { isDark, setTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();

  const toggleTheme = () => setTheme(isDark ? "light" : "dark");
  const toggleLanguage = () => setLanguage(language === "en" ? "ne" : "en");

  const colors = useColors();

  const buttonStyle = {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.muted,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("toggleTheme")}
        onPress={toggleTheme}
        style={buttonStyle}
      >
        <Feather
          name={isDark ? "sun" : "moon"}
          size={18}
          color={colors.foreground}
        />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("toggleLanguage")}
        onPress={toggleLanguage}
        style={buttonStyle}
      >
        <Text
          style={{
            color: colors.foreground,
            fontSize: 12,
            fontWeight: "700",
            fontFamily: "Inter_700Bold",
          }}
        >
          {language === "en" ? "ने" : "EN"}
        </Text>
      </Pressable>
    </View>
  );
}
