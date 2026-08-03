import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";

interface MapPickerProps {
  latitude?: number;
  longitude?: number;
  onLocationChange?: (lat: number, lng: number) => void;
  height?: number;
  readOnly?: boolean;
}

export default function MapPicker({
  height = 240,
  readOnly = false,
}: MapPickerProps) {
  const colors = useColors();
  const { t } = useLanguage();

  return (
    <View
      style={[
        styles.container,
        { height },
        { borderColor: colors.border, backgroundColor: colors.muted },
      ]}
    >
      <Text
        style={{
          color: colors.mutedForeground,
          fontSize: 13,
          fontFamily: "Inter_400Regular",
          textAlign: "center",
        }}
      >
        {readOnly
          ? t("mapPicker.availableOnMobile")
          : t("mapPicker.requiresDevBuild")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 12,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
});
