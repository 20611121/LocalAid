import { createServer } from "http";
import app from "./app.js";
import { logger } from "./lib/logger.js";
import {
  connectDB,
  User,
  getFallbackStorage,
} from "@workspace/mongodb";
import bcrypt from "bcryptjs";
import { wsManager } from "./lib/websocket.js";

const rawPort = process.env["PORT"] || "4000";

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

function validateEnvironment() {
  if (!process.env.MONGODB_ATLAS_URI && !process.env.MONGODB_URI) {
    return false;
  }
  return true;
}

async function ensureDemoUsers() {
  const demoUsers = [
    {
      email: "super_admin@localaid.np",
      username: "super_admin",
      password: "demo123",
      name: "Super Admin",
      role: "superadmin" as const,
      displayId: "SUP-0001",
      phone: "+977-9800000001",
    },
    {
      email: "admin@localaid.np",
      username: "admin",
      password: "demo123",
      name: "Admin User",
      role: "admin" as const,
      displayId: "ADM-0001",
      phone: "+977-9800000002",
    },
    {
      email: "citizen@localaid.com",
      username: "citizen",
      password: "demo123",
      name: "Citizen User",
      role: "citizen" as const,
      displayId: "CIT-0001",
      phone: "+977-9800000003",
    },
    {
      email: "volunteer@localaid.com",
      username: "volunteer",
      password: "demo123",
      name: "Volunteer User",
      role: "volunteer" as const,
      displayId: "VOL-0001",
      phone: "+977-9800000004",
    },
  ];

  const hashedPasswords = await Promise.all(
    demoUsers.map((u) => bcrypt.hash(u.password, 10)),
  );

  const fallbackStore = getFallbackStorage();
  for (let i = 0; i < demoUsers.length; i++) {
    const demoUser = demoUsers[i];
    const hashedPassword = hashedPasswords[i];

    const existingByEmail = await User.findOne({ email: demoUser.email });
    if (existingByEmail) continue;

    const existingByUsername = await User.findOne({ username: demoUser.username });
    if (existingByUsername) continue;

    const id = `usr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const userData = {
      id,
      name: demoUser.name,
      email: demoUser.email,
      username: demoUser.username,
      role: demoUser.role,
      passwordHash: hashedPassword,
      phone: demoUser.phone,
      displayId: demoUser.displayId,
      isVerified: true,
    };

    try {
      await User.create(userData);
    } catch {
      fallbackStore.data.users[demoUser.email] = {
        ...userData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
  }
}

const startServer = async () => {
  try {
    validateEnvironment();

    // Start server immediately without waiting for MongoDB connection
    const server = createServer(app);
    wsManager.init(server);

    server.listen(port, "0.0.0.0", () => {
      logger.info({ port, host: "0.0.0.0" }, "Server listening");
    });

    // Connect to MongoDB in background (non-blocking)
    (async () => {
      try {
        const connection = await connectDB();
        if (connection) {
          await ensureDemoUsers();
        }
      } catch (mongoError) {
        console.error("[MongoDB] Background connection error:", mongoError);
      }
    })().catch(console.error);
  } catch (err) {
    logger.error({ err }, "Failed to start server");
    process.exit(1);
  }
};

startServer();
