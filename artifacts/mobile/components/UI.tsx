import * as Haptics from "expo-haptics";
import React from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useColors } from "@/hooks/useColors";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function withAlpha(hex: string, alpha: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex + alpha : hex;
}

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?:
    | "primary"
    | "secondary"
    | "outline"
    | "ghost"
    | "destructive"
    | "accent";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  fullWidth = false,
  icon,
  style,
}: ButtonProps) {
  const colors = useColors();
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    if (disabled || loading) return;
    if (Platform.OS !== "web")
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  const getBg = () => {
    switch (variant) {
      case "primary":
        return colors.primary;
      case "secondary":
        return colors.secondary;
      case "outline":
        return "transparent";
      case "ghost":
        return "transparent";
      case "destructive":
        return colors.destructive;
      case "accent":
        return colors.accent;
      default:
        return colors.primary;
    }
  };

  const getFg = () => {
    switch (variant) {
      case "primary":
        return colors.primaryForeground;
      case "secondary":
        return colors.secondaryForeground;
      case "outline":
        return colors.primary;
      case "ghost":
        return colors.foreground;
      case "destructive":
        return colors.destructiveForeground;
      case "accent":
        return colors.accentForeground;
      default:
        return colors.primaryForeground;
    }
  };

  const getPadding = () => {
    switch (size) {
      case "sm":
        return { paddingHorizontal: 14, paddingVertical: 8 };
      case "md":
        return { paddingHorizontal: 22, paddingVertical: 13 };
      case "lg":
        return { paddingHorizontal: 30, paddingVertical: 17 };
    }
  };

  const getFontSize = () => {
    switch (size) {
      case "sm":
        return 13;
      case "md":
        return 15;
      case "lg":
        return 17;
    }
  };

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={() => {
        scale.value = withSpring(0.96);
      }}
      onPressOut={() => {
        scale.value = withSpring(1);
      }}
      style={[
        animStyle,
        {
          backgroundColor: getBg(),
          borderRadius: 16,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          borderWidth: variant === "outline" ? 1.5 : 0,
          borderColor: variant === "outline" ? colors.primary : undefined,
          opacity: disabled ? 0.5 : 1,
          alignSelf: fullWidth ? "stretch" : "flex-start",
          shadowColor:
            variant === "primary" || variant === "accent"
              ? colors.primary
              : undefined,
          shadowOffset:
            variant === "primary" || variant === "accent"
              ? { width: 0, height: 4 }
              : undefined,
          shadowOpacity:
            variant === "primary" || variant === "accent" ? 0.2 : 0,
          shadowRadius:
            variant === "primary" || variant === "accent" ? 12 : 0,
          elevation:
            variant === "primary" || variant === "accent" ? 4 : 0,
        },
        getPadding(),
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={getFg()} />
      ) : (
        <>
          {icon}
          <Text
            style={{
              color: getFg(),
              fontSize: getFontSize(),
              fontWeight: "600",
              fontFamily: "Inter_600SemiBold",
              letterSpacing: 0.2,
            }}
          >
            {title}
          </Text>
        </>
      )}
    </AnimatedPressable>
  );
}

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  padding?: number;
}

export function Card({ children, style, onPress, padding = 16 }: CardProps) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  if (onPress) {
    return (
      <AnimatedPressable
        onPress={onPress}
        onPressIn={() => {
          scale.value = withSpring(0.98);
        }}
        onPressOut={() => {
          scale.value = withSpring(1);
        }}
        style={[
          animStyle,
          {
            backgroundColor: colors.card,
            borderRadius: 16,
            padding,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.04,
            shadowRadius: 12,
            elevation: 3,
          },
          style,
        ]}
      >
        {children}
      </AnimatedPressable>
    );
  }

  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderRadius: 16,
          padding,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export type BadgeVariant =
  | "default"
  | "success"
  | "warning"
  | "error"
  | "info"
  | "accent"
  | "outline"
  | "overlay";

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  size?: "sm" | "md";
}

export function Badge({ label, variant = "default", size = "sm" }: BadgeProps) {
  const colors = useColors();

  const getBadgeColors = (): { bg: string; text: string } => {
    switch (variant) {
      case "success":
        return { bg: withAlpha(colors.success, "20"), text: colors.success };
      case "warning":
        return { bg: withAlpha(colors.warning, "20"), text: colors.warning };
      case "error":
        return { bg: withAlpha(colors.destructive, "20"), text: colors.destructive };
      case "info":
        return { bg: withAlpha(colors.info, "20"), text: colors.info };
      case "accent":
        return { bg: withAlpha(colors.accent, "20"), text: colors.accent };
      case "overlay":
        return {
          bg: withAlpha(colors.primaryForeground, "20"),
          text: colors.primaryForeground,
        };
      case "outline":
        return { bg: "transparent", text: colors.mutedForeground };
      default:
        return { bg: colors.muted, text: colors.mutedForeground };
    }
  };

  const { bg, text } = getBadgeColors();
  const fontSize = size === "sm" ? 11 : 13;
  const px = size === "sm" ? 10 : 14;
  const py = size === "sm" ? 4 : 6;

  return (
    <View
      style={{
        backgroundColor: bg,
        paddingHorizontal: px,
        paddingVertical: py,
        borderRadius: 100,
        borderWidth: variant === "outline" ? 1 : 0,
        borderColor: colors.border,
      }}
    >
      <Text
        style={{
          color: text,
          fontSize,
          fontWeight: "600",
          fontFamily: "Inter_600SemiBold",
          letterSpacing: 0.3,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

interface AvatarProps {
  name: string;
  size?: number;
  uri?: string;
  role?: string;
}

export function Avatar({ name, size = 40, uri, role }: AvatarProps) {
  const colors = useColors();

  const getRoleColor = () => {
    switch (role) {
      case "volunteer":
        return colors.info;
      default:
        return colors.primary;
    }
  };

  const safeName = name || "?";
  const initials = safeName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: getRoleColor(),
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
        />
      ) : (
        <Text
          style={{
            color: colors.primaryForeground,
            fontSize: Math.max(size * 0.38, 12),
            fontWeight: "800",
            fontFamily: "Inter_800ExtraBold",
            letterSpacing: 0.5,
            includeFontPadding: false,
            textAlignVertical: "center",
          }}
        >
          {initials}
        </Text>
      )}
    </View>
  );
}

interface StatCardProps {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  color?: string;
  subtitle?: string;
}

export function StatCard({
  label,
  value,
  icon,
  color,
  subtitle,
}: StatCardProps) {
  const colors = useColors();
  const c = color ?? colors.primary;

  return (
    <Card style={{ flex: 1, minWidth: 140 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 12,
        }}
      >
        <Text
          style={{
            fontSize: 13,
            color: colors.mutedForeground,
            fontFamily: "Inter_500Medium",
            letterSpacing: 0.2,
          }}
        >
          {label}
        </Text>
        {icon && (
          <View
            style={{
              backgroundColor: withAlpha(c, "12"),
              borderRadius: 10,
              padding: 8,
            }}
          >
            {icon}
          </View>
        )}
      </View>
      <Text
        style={{
          fontSize: 30,
          fontWeight: "700",
          color: colors.foreground,
          fontFamily: "Inter_700Bold",
          letterSpacing: -0.5,
        }}
      >
        {value}
      </Text>
      {subtitle && (
        <Text
          style={{
            fontSize: 12,
            color: colors.mutedForeground,
            marginTop: 4,
            fontFamily: "Inter_400Regular",
          }}
        >
          {subtitle}
        </Text>
      )}
    </Card>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: { label: string; onPress: () => void };
  icon?: React.ReactNode;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: EmptyStateProps) {
  const colors = useColors();
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 48,
        gap: 16,
      }}
    >
      <View
        style={{
          backgroundColor: withAlpha(colors.primary, "10"),
          borderRadius: 28,
          padding: 24,
          marginBottom: 8,
        }}
      >
        {icon || (
          <Image
            source={require("../assets/images/icon.png")}
            style={{ width: 40, height: 40, borderRadius: 20 }}
            resizeMode="contain"
          />
        )}
      </View>
      <Text
        style={{
          fontSize: 20,
          fontWeight: "700",
          color: colors.foreground,
          textAlign: "center",
          fontFamily: "Inter_700Bold",
          letterSpacing: -0.3,
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          fontSize: 15,
          color: colors.mutedForeground,
          textAlign: "center",
          lineHeight: 22,
          fontFamily: "Inter_400Regular",
          maxWidth: 280,
        }}
      >
        {description}
      </Text>
      {action && (
        <Button
          title={action.label}
          onPress={action.onPress}
          style={{ marginTop: 8, alignSelf: "center" }}
        />
      )}
    </View>
  );
}

interface SectionHeaderProps {
  title: string;
  action?: { label: string; onPress: () => void };
}

export function SectionHeader({ title, action }: SectionHeaderProps) {
  const colors = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 14,
      }}
    >
      <Text
        style={{
          fontSize: 19,
          fontWeight: "700",
          color: colors.foreground,
          fontFamily: "Inter_700Bold",
          letterSpacing: -0.3,
        }}
      >
        {title}
      </Text>
      {action && (
        <Pressable onPress={action.onPress}>
          <Text
            style={{
              fontSize: 14,
              color: colors.primary,
              fontFamily: "Inter_600SemiBold",
            }}
          >
            {action.label}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export function Divider({ style }: { style?: ViewStyle }) {
  const colors = useColors();
  return (
    <View
      style={[
        { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
        style,
      ]}
    />
  );
}

export function LoadingScreen() {
  const colors = useColors();
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.background,
        padding: 24,
      }}
    >
      <View
        style={{
          backgroundColor: colors.card,
          borderRadius: 20,
          alignItems: "center",
          padding: 32,
          minWidth: 280,
          gap: 16,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.06,
          shadowRadius: 16,
          elevation: 4,
        }}
      >
        <Image
          source={require("../assets/images/icon.png")}
          style={{ width: 64, height: 64, borderRadius: 16 }}
          resizeMode="contain"
        />
        <Text
          style={{
            fontSize: 22,
            fontWeight: "700",
            color: colors.foreground,
            fontFamily: "Inter_700Bold",
            letterSpacing: -0.3,
          }}
        >
          LocalAid
        </Text>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text
          style={{
            fontSize: 13,
            color: colors.mutedForeground,
            textAlign: "center",
            fontFamily: "Inter_400Regular",
            lineHeight: 18,
          }}
        >
          Bringing your requests, campaigns, and updates together.
        </Text>
      </View>
    </View>
  );
}

interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function Skeleton({
  width = "100%",
  height = 16,
  borderRadius = 8,
  style,
}: SkeletonProps) {
  const colors = useColors();
  return (
    <View
      style={[
        {
          width: width as number,
          height,
          borderRadius,
          backgroundColor: colors.muted,
        },
        style,
      ]}
    />
  );
}

export function SkeletonCard() {
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Skeleton width={44} height={44} borderRadius={22} />
        <View style={{ flex: 1, gap: 6 }}>
          <Skeleton height={14} />
          <Skeleton width="60%" height={12} />
        </View>
      </View>
      <Skeleton height={12} />
      <Skeleton width="80%" height={12} />
    </Card>
  );
}

interface TagChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}

export function TagChip({ label, selected = false, onPress }: TagChipProps) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 100,
        backgroundColor: selected ? colors.primary : colors.muted,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
      }}
    >
      <Text
        style={{
          fontSize: 13,
          color: selected ? colors.primaryForeground : colors.mutedForeground,
          fontFamily: "Inter_500Medium",
          letterSpacing: 0.2,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function UrgencyBar({ urgency }: { urgency: number }) {
  const colors = useColors();
  const getColor = () => {
    if (urgency >= 5) return colors.destructive;
    if (urgency >= 4) return colors.warning;
    if (urgency >= 3) return colors.warning;
    if (urgency >= 2) return colors.info;
    return colors.success;
  };
  const getLabel = () => {
    if (urgency >= 5) return "Critical";
    if (urgency >= 4) return "High";
    if (urgency >= 3) return "Medium";
    if (urgency >= 2) return "Low";
    return "Minimal";
  };
  const c = getColor();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ flexDirection: "row", gap: 2 }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <View
            key={i}
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: i <= urgency ? c : colors.muted,
            }}
          />
        ))}
      </View>
      <Text
        style={{
          fontSize: 11,
          color: c,
          fontFamily: "Inter_600SemiBold",
          letterSpacing: 0.2,
        }}
      >
        {getLabel()}
      </Text>
    </View>
  );
}
