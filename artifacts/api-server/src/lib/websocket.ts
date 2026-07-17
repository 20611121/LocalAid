import { Server as HttpServer } from "http";
import { WebSocketServer, WebSocket } from "ws";

interface WSMessage {
  type: string;
  payload: any;
}

class WebSocketManager {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, Set<WebSocket>> = new Map();

  init(server: HttpServer) {
    this.wss = new WebSocketServer({ server, path: "/ws" });

    this.wss.on("connection", (ws, req) => {
      const url = new URL(req.url || "", `http://${req.headers.host}`);
      const room = url.searchParams.get("room") || "general";

      if (!this.clients.has(room)) {
        this.clients.set(room, new Set());
      }
      this.clients.get(room)!.add(ws);

      ws.on("close", () => {
        this.clients.get(room)?.delete(ws);
        if (this.clients.get(room)?.size === 0) {
          this.clients.delete(room);
        }
      });

      ws.on("message", (data) => {
        try {
          const msg = JSON.parse(data.toString()) as WSMessage;
          this.handleMessage(ws, room, msg);
        } catch {}
      });

      ws.send(JSON.stringify({ type: "connected", payload: { room } }));
    });
  }

  private handleMessage(ws: WebSocket, _room: string, msg: WSMessage) {
    if (msg.type === "ping") {
      ws.send(JSON.stringify({ type: "pong" }));
    }
  }

  broadcast(room: string, type: string, payload: any) {
    const clients = this.clients.get(room);
    if (!clients) return;
    const data = JSON.stringify({ type, payload });
    clients.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    });
  }

  broadcastAll(type: string, payload: any) {
    this.clients.forEach((clients) => {
      const data = JSON.stringify({ type, payload });
      clients.forEach((ws) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(data);
        }
      });
    });
  }

  getClientCount(): number {
    let count = 0;
    this.clients.forEach((clients) => {
      count += clients.size;
    });
    return count;
  }
}

export const wsManager = new WebSocketManager();
