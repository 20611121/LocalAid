import { useEffect, useState } from "react";
import * as api from "@/lib/api";

export type ConnectivityStatus = "online" | "offline" | "connecting";

export function useConnectivity(): ConnectivityStatus {
  const [status, setStatus] = useState<ConnectivityStatus>("connecting");

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      const healthy = await api.checkApiHealth();
      if (!cancelled) setStatus(healthy ? "online" : "offline");
    };

    check();
    const interval = setInterval(check, 15000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return status;
}
