type RealtimeListener = (entity: string, action: string, data: any) => void;

const listeners = new Set<RealtimeListener>();
let ws: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let pingTimer: ReturnType<typeof setInterval> | null = null;
let apiUrl = "";
let userId = "";
let role = "";
let authToken = "";

export function onRealtimeEvent(listener: RealtimeListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyListeners(entity: string, action: string, data: any) {
  listeners.forEach((l) => {
    try { l(entity, action, data); } catch {}
  });
}

export function connectRealtime(baseUrl: string, newUserId?: string, newRole?: string, token?: string) {
  apiUrl = baseUrl;
  if (newUserId) userId = newUserId;
  if (newRole) role = newRole;
  if (token) authToken = token;
  if (ws) return;

  const url = baseUrl.replace(/^http/, "ws");
  const query = new URLSearchParams();
  if (userId) query.set("userId", userId);
  if (role) query.set("role", role);
  if (authToken) query.set("token", authToken);

  try {
    ws = new WebSocket(`${url}/ws?${query.toString()}`);

    ws.onopen = () => {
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
  reconnectTimer = null;
  pingTimer = null;
  apiUrl = "";
  userId = "";
  role = "";
  authToken = "";
}

function scheduleReconnect() {
  clearTimeout(reconnectTimer!);
  reconnectTimer = setTimeout(() => {
    ws = null;
    connectRealtime(apiUrl, userId, role, authToken);
  }, 3000);
}
