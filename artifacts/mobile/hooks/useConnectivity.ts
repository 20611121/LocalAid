import NetInfo from "@react-native-community/netinfo";
import { useEffect, useRef, useState } from "react";
import * as api from "@/lib/api";

export type ConnectivityStatus = "online" | "offline" | "connecting";

const HEALTH_POLL_MS = 15000;

export function useConnectivity(): ConnectivityStatus {
  const [status, setStatus] = useState<ConnectivityStatus>("connecting");
  const deviceConnectedRef = useRef<boolean | null>(null);
  const apiReachableRef = useRef<boolean>(true);
  const checkRef = useRef<() => void>(() => {});

  useEffect(() => {
    let cancelled = false;
    let interval: ReturnType<typeof setInterval> | null = null;

    const reconcile = () => {
      if (cancelled) return;
      if (deviceConnectedRef.current === false) {
        setStatus("offline");
      } else if (deviceConnectedRef.current === true && !apiReachableRef.current) {
        setStatus("offline");
      } else if (deviceConnectedRef.current === true) {
        setStatus("online");
      } else {
        setStatus("connecting");
      }
    };

    const check = async () => {
      let reachable = false;
      try {
        reachable = await api.checkApiHealth();
      } catch {
        reachable = false;
      }
      apiReachableRef.current = reachable;
      reconcile();
    };
    checkRef.current = check;

    const applyDeviceState = (isConnected: boolean | null) => {
      deviceConnectedRef.current = isConnected;
      reconcile();
    };

    const unsubscribe = NetInfo.addEventListener((state) => {
      applyDeviceState(state.isConnected);
    });

    NetInfo.fetch()
      .then((state) => applyDeviceState(state.isConnected))
      .catch(() => {});

    check();
    interval = setInterval(check, HEALTH_POLL_MS);

    return () => {
      cancelled = true;
      if (interval) clearInterval(interval);
      unsubscribe();
    };
  }, []);

  return status;
}
