import { Feather } from "@expo/vector-icons";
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
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.primaryForeground + "33",
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("toggleTheme")}
        onPress={toggleTheme}
        style={buttonStyle}
      >
        <Feather
          name={isDark ? "sun" : "moon"}
          size={18}
          color={colors.primaryForeground}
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
            color: colors.primaryForeground,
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
