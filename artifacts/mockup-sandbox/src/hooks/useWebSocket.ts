import { useEffect, useRef, useCallback, useState } from "react";

type WSMessage = {
  type: string;
  payload: any;
};

type WSCallback = (message: WSMessage) => void;

export function useWebSocket(room: string = "general", onMessage?: WSCallback) {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>(undefined);
  const pingIntervalRef = useRef<NodeJS.Timeout>(undefined);

  const connect = useCallback(() => {
    try {
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:4000";
      const wsUrl = apiBase.replace(/^http/, "ws") + `/ws?room=${room}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        // Send ping every 30s to keep alive
        pingIntervalRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "ping" }));
          }
        }, 30000);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as WSMessage;
          if (msg.type === "pong") return; // ignore pong
          onMessage?.(msg);
        } catch {}
      };

      ws.onclose = () => {
        setConnected(false);
        clearInterval(pingIntervalRef.current);
        // Reconnect after 3 seconds
        reconnectTimeoutRef.current = setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      // Retry
      reconnectTimeoutRef.current = setTimeout(connect, 3000);
    }
  }, [room, onMessage]);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectTimeoutRef.current);
      clearInterval(pingIntervalRef.current);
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
