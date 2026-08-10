import React, { useEffect, useState } from "react";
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

const KATHMANDU_REGION = {
  latitude: 27.7172,
  longitude: 85.324,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

interface LazyMaps {
  MapView: any;
  Marker: any;
}

let mapsCache: LazyMaps | null = null;
let mapsPromise: Promise<LazyMaps | null> | null = null;

function loadMaps(): Promise<LazyMaps | null> {
  if (mapsCache) return Promise.resolve(mapsCache);
  if (!mapsPromise) {
    mapsPromise = (async () => {
      try {
        const mod: any = await import("react-native-maps");
        const MapView = mod.default || mod.MapView;
        const Marker = mod.Marker;
        if (MapView && Marker) {
          mapsCache = { MapView, Marker };
          return mapsCache;
        }
        return null;
      } catch {
        // react-native-maps not available (e.g. Expo Go) - use fallback
        return null;
      }
    })();
  }
  return mapsPromise;
}

function MapFallback({
  height,
  readOnly,
  latitude,
  longitude,
}: {
  height: number;
  readOnly: boolean;
  latitude?: number;
  longitude?: number;
}) {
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
      {latitude != null && longitude != null && (
        <Text
          style={{
            color: colors.mutedForeground,
            fontSize: 11,
            fontFamily: "Inter_400Regular",
            textAlign: "center",
            marginTop: 8,
          }}
        >
          {latitude.toFixed(4)}, {longitude.toFixed(4)}
        </Text>
      )}
    </View>
  );
}

export default function MapPicker({
  latitude,
  longitude,
  onLocationChange,
  height = 240,
  readOnly = false,
}: MapPickerProps) {
  const colors = useColors();
  const { t } = useLanguage();
  const [region] = useState(
    latitude && longitude
      ? { latitude, longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }
      : KATHMANDU_REGION,
  );
  const [maps, setMaps] = useState<LazyMaps | null>(mapsCache);

  useEffect(() => {
    let cancelled = false;
    loadMaps().then((m) => {
      if (!cancelled) setMaps(m);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!maps) {
    return (
      <MapFallback
        height={height}
        readOnly={readOnly}
        latitude={latitude}
        longitude={longitude}
      />
    );
  }

  const { MapView, Marker } = maps;

  return (
    <View
      style={[styles.container, { height }, { borderColor: colors.border }]}
    >
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={region}
        scrollEnabled={!readOnly}
        zoomEnabled={!readOnly}
        showsUserLocation={!readOnly}
        showsMyLocationButton={!readOnly}
      >
        <Marker
          coordinate={{
            latitude: region.latitude,
            longitude: region.longitude,
          }}
          title={t("mapPicker.yourLocation")}
          draggable={!readOnly}
          onDragEnd={
            onLocationChange
              ? (e: any) => {
                  const { latitude: lat, longitude: lng } =
                    e.nativeEvent.coordinate;
                  onLocationChange(lat, lng);
                }
              : undefined
          }
        />
      </MapView>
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
