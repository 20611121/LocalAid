import { Feather } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Button } from "@/components/UI";
import { useColors } from "@/hooks/useColors";

export type ModalType = "success" | "error" | "warning" | "info";

interface ThemedModalProps {
  visible: boolean;
  title: string;
  message: string;
  type?: ModalType;
  buttonLabel?: string;
  onClose: () => void;
  actions?: {
    label: string;
    onPress: () => void;
    variant?: "primary" | "secondary" | "outline" | "destructive";
  }[];
}

export default function ThemedModal({
  visible,
  title,
  message,
  type = "info",
  buttonLabel = "OK",
  onClose,
  actions,
}: ThemedModalProps) {
  const colors = useColors();
  const scale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(scale, {
        toValue: 1,
        friction: 6,
        tension: 80,
        useNativeDriver: true,
      }).start();
    } else {
      scale.setValue(0);
    }
  }, [visible, type]);

  const getTypeDetails = () => {
    switch (type) {
      case "success":
        return {
          icon: "check-circle" as const,
          color: colors.success || "#10B981",
        };
      case "error":
        return {
          icon: "alert-circle" as const,
          color: colors.destructive || "#EF4444",
        };
      case "warning":
        return {
          icon: "alert-triangle" as const,
          color: colors.warning || "#F59E0B",
        };
      case "info":
      default:
        return {
          icon: "info" as const,
          color: colors.info || "#3B82F6",
        };
    }
  };

  const { icon, color } = getTypeDetails();
  const startColor = color;
  const endColor = color + "CC";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Animated.View
          style={[
            styles.modal,
            {
              backgroundColor: colors.card,
              transform: [{ scale }],
              overflow: "hidden",
              padding: 0,
            },
          ]}
        >
          <LinearGradient
            colors={[startColor, endColor]}
            style={{ width: "100%", paddingVertical: 28, alignItems: "center" }}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View
              style={[
                styles.iconWrap,
                {
                  backgroundColor: colors.primaryForeground + "33",
                  marginBottom: 0,
                },
              ]}
            >
              <Feather name={icon} size={36} color={colors.primaryForeground} />
            </View>
          </LinearGradient>
          <View style={{ width: "100%", padding: 24, alignItems: "center" }}>
            <Text style={[styles.title, { color: colors.foreground }]}>
              {title}
            </Text>
            <Text style={[styles.message, { color: colors.mutedForeground }]}>
              {message}
            </Text>

            <View style={styles.buttonContainer}>
              {actions && actions.length > 0 ? (
                actions.map((act, idx) => (
                  <Button
                    key={idx}
                    title={act.label}
                    onPress={act.onPress}
                    variant={act.variant || "primary"}
                    style={{ flex: 1, marginLeft: idx > 0 ? 8 : 0 }}
                  />
                ))
              ) : (
                <Button
                  title={buttonLabel}
                  onPress={onClose}
                  variant="primary"
                  style={{ width: "100%" }}
                  fullWidth
                />
              )}
            </View>
          </View>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  modal: {
    width: "100%",
    maxWidth: 320,
    borderRadius: 20,
    padding: 28,
    alignItems: "center",
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    marginBottom: 8,
    textAlign: "center",
  },
  message: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
  },
  buttonContainer: {
    flexDirection: "row",
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
});
