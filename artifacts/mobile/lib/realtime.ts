type RealtimeListener = (entity: string, action: string, data: any) => void;

const listeners = new Set<RealtimeListener>();
let ws: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let pingTimer: ReturnType<typeof setInterval> | null = null;
let connected = false;
let apiUrl = "";
let userId = "";
let role = "";

export function onRealtimeEvent(listener: RealtimeListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyListeners(entity: string, action: string, data: any) {
  listeners.forEach((l) => {
    try { l(entity, action, data); } catch {}
  });
}

export function connectRealtime(baseUrl: string, newUserId?: string, newRole?: string) {
  apiUrl = baseUrl;
  if (newUserId) userId = newUserId;
  if (newRole) role = newRole;
  if (ws) return;

  const url = baseUrl.replace(/^http/, "ws");
  const query = new URLSearchParams();
  if (userId) query.set("userId", userId);
  if (role) query.set("role", role);

  try {
    ws = new WebSocket(`${url}/ws?${query.toString()}`);

    ws.onopen = () => {
      connected = true;
      pingTimer = setInterval(() => {
        if (ws?.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping" }));
        }
      }, 25000);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "pong" || msg.type === "connected") return;
        const payload = msg.payload || {};
        notifyListeners(msg.type?.split(":")[0] || "unknown", msg.type?.split(":")[1] || "updated", payload);
      } catch {}
    };

    ws.onclose = () => {
      connected = false;
      clearInterval(pingTimer!);
      scheduleReconnect();
    };

    ws.onerror = () => {
      ws?.close();
    };
  } catch {
    scheduleReconnect();
  }
}

export function disconnectRealtime() {
  clearTimeout(reconnectTimer!);
  clearInterval(pingTimer!);
  if (ws) {
    ws.onclose = null;
    ws.close();
    ws = null;
  }
  connected = false;
}

function scheduleReconnect() {
  clearTimeout(reconnectTimer!);
  reconnectTimer = setTimeout(() => {
    ws = null;
    connectRealtime(apiUrl, userId, role);
  }, 3000);
}

export function isRealtimeConnected(): boolean {
  return connected;
}
