import { Server as HttpServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import mongoose from "mongoose";
import { isMongoConnected } from "@workspace/mongodb";

interface WSMessage {
  type: string;
  payload: any;
}

class RealtimeManager {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, Set<WebSocket>> = new Map();
  private allClients: Set<WebSocket> = new Set();

  init(server: HttpServer) {
    this.wss = new WebSocketServer({ server, path: "/ws" });

    this.wss.on("connection", (ws, req) => {
      const url = new URL(req.url || "", `http://${req.headers.host}`);
      const userId = url.searchParams.get("userId") || "";
      const role = url.searchParams.get("role") || "";

      this.allClients.add(ws);

      // Subscribe user to personal room
      if (userId) {
        if (!this.clients.has(`user:${userId}`)) {
          this.clients.set(`user:${userId}`, new Set());
        }
        this.clients.get(`user:${userId}`)!.add(ws);
      }

      // Subscribe to role room
      if (role) {
        if (!this.clients.has(`role:${role}`)) {
          this.clients.set(`role:${role}`, new Set());
        }
        this.clients.get(`role:${role}`)!.add(ws);
      }

      ws.on("close", () => {
        this.allClients.delete(ws);
        this.clients.forEach((clients) => clients.delete(ws));
      });

      ws.on("message", (data) => {
        try {
          const msg = JSON.parse(data.toString()) as WSMessage;
          if (msg.type === "ping") {
            ws.send(JSON.stringify({ type: "pong" }));
          }
        } catch {}
      });

      ws.send(JSON.stringify({ type: "connected", payload: { userId, role } }));
    });
  }

  broadcast(entity: string, action: string, payload: any) {
    const data = JSON.stringify({ type: `${entity}:${action}`, payload });
    const rooms = this.targetRooms(entity, payload);
    this.broadcastToRooms(rooms, data);
  }

  /**
   * Determine which rooms an entity change should be delivered to.
   * Personal updates go to user:{id}; platform-wide updates go to
   * admin/ngo role rooms so the web admin portal stays in sync.
   */
  private targetRooms(entity: string, doc: any): string[] {
    const rooms = new Set<string>();
    const addUser = (id: any) => {
      if (id) rooms.add(`user:${id}`);
    };
    const addRole = (role: any) => {
      if (role) rooms.add(`role:${role}`);
    };

    // Admins and NGOs observe platform-level entity changes
    const platformRoles = ["admin", "superadmin", "ngo"];

    switch (entity) {
      case "request":
        addUser(doc.citizenId);
        addUser(doc.assignedVolunteerId);
        addUser(doc.assignedNgoId);
        platformRoles.forEach(addRole);
        break;
      case "campaign":
        addUser(doc.ngoId);
        (Array.isArray(doc.participants) ? doc.participants : []).forEach(
          (p: any) => addUser(p.userId),
        );
        platformRoles.forEach(addRole);
        break;
      case "user":
        addUser(doc.id);
        addRole(doc.role);
        platformRoles.forEach(addRole);
        break;
      case "notification":
        addUser(doc.userId);
        break;
      case "chatmessage":
        addUser(doc.senderId);
        break;
      default:
        platformRoles.forEach(addRole);
    }

    return Array.from(rooms);
  }

  private broadcastToRooms(rooms: string[], data: string) {
    const sent = new Set<WebSocket>();
    rooms.forEach((room) => {
      const members = this.clients.get(room);
      if (!members) return;
      members.forEach((ws) => {
        if (ws.readyState === WebSocket.OPEN && !sent.has(ws)) {
          sent.add(ws);
          ws.send(data);
        }
      });
    });
  }

  getClientCount(): number {
    return this.allClients.size;
  }
}

export const realtimeManager = new RealtimeManager();

let changeStreamsStarted = false;

export function startChangeStreams() {
  if (changeStreamsStarted) return;
  changeStreamsStarted = true;

  const watch = async () => {
    if (!isMongoConnected() || !mongoose.connection.db) {
      setTimeout(watch, 5000);
      return;
    }

    const db = mongoose.connection.db;
    const collections = ["requests", "campaigns", "users", "notifications", "chatmessages"];

    for (const name of collections) {
      try {
        const collection = db.collection(name);
        const changeStream = collection.watch([], { fullDocument: "updateLookup" });

        const entityMap: Record<string, string> = {
          requests: "request",
          campaigns: "campaign",
          users: "user",
          notifications: "notification",
          chatmessages: "chatmessage",
        };

        changeStream.on("change", (change: any) => {
          const entity = entityMap[name] || name;
          const action = change.operationType === "insert" ? "created"
            : change.operationType === "update" ? "updated"
            : change.operationType === "delete" ? "deleted"
            : "changed";

          const doc = change.fullDocument || change.documentKey;
          realtimeManager.broadcast(entity, action, doc);
        });

        changeStream.on("error", () => {
          setTimeout(watch, 5000);
        });
      } catch {
        setTimeout(watch, 5000);
      }
    }
  };

  watch();
}
