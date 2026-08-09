import Feather from "@expo/vector-icons/Feather";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  Dimensions,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/UI";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";

const { width } = Dimensions.get("window");

export default function OnboardingScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatRef = useRef<FlatList>(null);
  const progress = useSharedValue(0);

  const CITIZEN_STEPS = [
    {
      icon: "help-circle" as const,
      title: t("onboarding.requestHelp"),
      description: t("onboarding.requestHelpDesc"),
      color: "#1A6B4A",
    },
    {
      icon: "map-pin" as const,
      title: t("onboarding.localSupport"),
      description: t("onboarding.localSupportDesc"),
      color: "#F07020",
    },
    {
      icon: "bell" as const,
      title: t("onboarding.realTime"),
      description: t("onboarding.realTimeDesc"),
      color: "#10B981",
    },
  ];

  const VOLUNTEER_STEPS = [
    {
      icon: "heart" as const,
      title: t("onboarding.makeDifference"),
      description: t("onboarding.makeDifferenceDesc"),
      color: "#1A6B4A",
    },
    {
      icon: "clock" as const,
      title: t("onboarding.flexibleHelp"),
      description: t("onboarding.flexibleHelpDesc"),
      color: "#F07020",
    },
    {
      icon: "award" as const,
      title: t("onboarding.earnRecognition"),
      description: t("onboarding.earnRecognitionDesc"),
      color: "#10B981",
    },
  ];

  const steps = user?.role === "volunteer" ? VOLUNTEER_STEPS : CITIZEN_STEPS;

  const isLast = currentIndex === steps.length - 1;

  const handleNext = () => {
    if (isLast) {
      router.replace("/(main)");
      return;
    }
    const next = currentIndex + 1;
    setCurrentIndex(next);
    flatRef.current?.scrollToIndex({ index: next, animated: true });
    progress.value = withSpring(next / (steps.length - 1));
  };

  const handleSkip = () => router.replace("/(main)");

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text
          style={{
            color: colors.mutedForeground,
            fontSize: 13,
            fontFamily: "Inter_400Regular",
          }}
        >
          {t("onboarding.step", { current: currentIndex + 1, total: steps.length })}
        </Text>
        <Pressable onPress={handleSkip}>
          <Text
            style={{
              color: colors.mutedForeground,
              fontSize: 14,
              fontFamily: "Inter_500Medium",
            }}
          >
            {t("onboarding.skip")}
          </Text>
        </Pressable>
      </View>

      <FlatList
        ref={flatRef}
        data={steps}
        keyExtractor={(_, i) => String(i)}
        horizontal
        pagingEnabled
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => (
          <View
            style={{
              width,
              paddingHorizontal: 32,
              alignItems: "center",
              justifyContent: "center",
              flex: 1,
            }}
          >
            <LinearGradient
              colors={[item.color + "20", item.color + "10"]}
              style={styles.iconBg}
            >
              <Feather name={item.icon} size={52} color={item.color} />
            </LinearGradient>
            <Text style={[styles.stepTitle, { color: colors.foreground }]}>
              {item.title}
            </Text>
            <Text style={[styles.stepDesc, { color: colors.mutedForeground }]}>
              {item.description}
            </Text>
          </View>
        )}
      />

      <View style={[styles.footer, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.dots}>
          {steps.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor:
                    i === currentIndex ? colors.primary : colors.muted,
                  width: i === currentIndex ? 24 : 8,
                },
              ]}
            />
          ))}
        </View>
        <Button
          title={isLast ? t("onboarding.getStarted") : t("onboarding.next")}
          onPress={handleNext}
          fullWidth
          size="lg"
          icon={
            !isLast ? (
              <Feather name="arrow-right" size={16} color="#fff" />
            ) : (
              <Feather name="check" size={16} color="#fff" />
            )
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingBottom: 12,
  },
  iconBg: {
    width: 130,
    height: 130,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 32,
  },
  stepTitle: {
    fontSize: 26,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    textAlign: "center",
    marginBottom: 12,
    lineHeight: 34,
  },
  stepDesc: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 24,
  },
  footer: {
    padding: 24,
    gap: 20,
  },
  dots: {
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
});
