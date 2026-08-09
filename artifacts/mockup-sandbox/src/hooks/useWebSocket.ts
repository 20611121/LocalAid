import { useEffect, useRef, useCallback, useState } from "react";

type EntityHandler = {
  entity: string;
  action: string;
  handler: (data: any) => void;
};

export function useWebSocket(
  handlers?: EntityHandler[],
) {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const connect = useCallback(() => {
    try {
      const apiBase = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || (typeof window !== "undefined" && window.location?.origin ? `${window.location.origin}` : "http://localhost:4000");
      const baseUrl = apiBase.replace(/\/api\/?$/, "").replace(/\/$/, "");
      const userId = (typeof window !== "undefined" && localStorage.getItem("user_id")) || "";
      const role = (typeof window !== "undefined" && localStorage.getItem("user_role")) || "";
      const token = (typeof window !== "undefined" && localStorage.getItem("admin_token")) || "";
      const query = new URLSearchParams();
      if (userId) query.set("userId", userId);
      if (role) query.set("role", role);
      if (token) query.set("token", token);
      const wsUrl = baseUrl.replace(/^http/, "ws") + "/ws?" + query.toString();
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        pingTimerRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "ping" }));
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          // Socket.io Engine.IO messages start with a number
          if (typeof msg === "string" && msg.startsWith("0")) return;
          if (msg.type === "pong" || msg.type === "connected") return;
          const payload = msg.payload || {};
          const entity = msg.type?.split(":")[0] || "unknown";
          const action = msg.type?.split(":")[1] || "updated";
          if (handlers) {
            for (const h of handlers) {
              if (h.entity === entity && h.action === action) {
                h.handler(payload);
              }
            }
          }
        } catch {}
      };

      ws.onclose = () => {
        setConnected(false);
        clearInterval(pingTimerRef.current ?? undefined);
        reconnectTimerRef.current = setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      reconnectTimerRef.current = setTimeout(connect, 3000);
    }
  }, [handlers]);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectTimerRef.current ?? undefined);
      clearInterval(pingTimerRef.current ?? undefined);
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((type: string, payload: any) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, payload }));
    }
  }, []);

  return { connected, send };
}
