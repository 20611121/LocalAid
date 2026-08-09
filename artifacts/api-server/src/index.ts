import { createServer } from "http";
import app from "./app.js";
import { logger } from "./lib/logger.js";
import { connectDB, User, Request, Campaign } from "@workspace/mongodb";
import bcrypt from "bcryptjs";
import { realtimeManager, startChangeStreams } from "./lib/realtime.js";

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

  const createdUserIds: string[] = [];

  for (let i = 0; i < demoUsers.length; i++) {
    const demoUser = demoUsers[i];
    const hashedPassword = hashedPasswords[i];

    const existingByEmail = await User.findOne({ email: demoUser.email });
    if (existingByEmail) {
      createdUserIds.push(existingByEmail.id);
      continue;
    }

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
      createdUserIds.push(id);
    } catch (err) {
      logger.warn({ err }, `Failed to create demo user ${demoUser.email}`);
    }
  }

  await ensureDemoTasksAndCampaigns(createdUserIds, demoUsers);
}

async function ensureDemoTasksAndCampaigns(
  userIds: string[],
  demoUsers: Array<{ email: string; name: string; role: string }>,
) {
  const citizenId = userIds[2];
  const volunteerId = userIds[3];

  const existingTasks = await Request.countDocuments();
  if (existingTasks > 0) return;

  const now = new Date().toISOString();
  const tasks = [
    {
      id: `req-pending-${Date.now()}`,
      citizenId,
      citizenName: demoUsers[2].name,
      title: "Rice Distribution Request",
      description: "Need 10kg rice for family of 5 in Itahari-12.",
      category: "food",
      urgency: 2,
      status: "submitted",
      district: "Itahari",
      address: "Ward 12, Itahari",
      location: { address: "Ward 12, Itahari", district: "Itahari", lat: 26.66, lng: 87.28 },
      assignedVolunteerId: undefined,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `req-inprogress-${Date.now()}`,
      citizenId,
      citizenName: demoUsers[2].name,
      title: "Medical Supply Pickup",
      description: "Collect blood pressure medicines from pharmacy.",
      category: "health",
      urgency: 3,
      status: "in_progress",
      district: "Itahari",
      address: "Ward 8, Itahari",
      location: { address: "Ward 8, Itahari", district: "Itahari", lat: 26.65, lng: 87.27 },
      assignedVolunteerId: volunteerId,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `req-completed-${Date.now()}`,
      citizenId,
      citizenName: demoUsers[2].name,
      title: "Flood Shelter Transport",
      description: "Transport elderly neighbour to flood shelter.",
      category: "shelter",
      urgency: 5,
      status: "completed",
      district: "Itahari",
      address: "Ward 3, Itahari",
      location: { address: "Ward 3, Itahari", district: "Itahari", lat: 26.64, lng: 87.29 },
      assignedVolunteerId: volunteerId,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `req-resolved-${Date.now()}`,
      citizenId,
      citizenName: demoUsers[2].name,
      title: "Water Tanker Coordination",
      description: "Coordinate water tanker delivery for neighbourhood.",
      category: "water",
      urgency: 4,
      status: "completed",
      district: "Itahari",
      address: "Ward 5, Itahari",
      location: { address: "Ward 5, Itahari", district: "Itahari", lat: 26.67, lng: 87.26 },
      assignedVolunteerId: volunteerId,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `req-accepted-${Date.now()}`,
      citizenId,
      citizenName: demoUsers[2].name,
      title: "Blanket Distribution Help",
      description: "Distribute blankets to5 families in flood-affected area.",
      category: "relief",
      urgency: 3,
      status: "accepted",
      district: "Itahari",
      address: "Ward 7, Itahari",
      location: { address: "Ward 7, Itahari", district: "Itahari", lat: 26.68, lng: 87.25 },
      assignedVolunteerId: volunteerId,
      createdAt: now,
      updatedAt: now,
    },
  ];

  for (const task of tasks) {
    await Request.create(task).catch(() => {});
  }

  const campaigns = [
    {
      id: `camp-published-${Date.now()}`,
      ngoId: userIds[0],
      ngoName: demoUsers[0].name,
      title: "Flood Relief Distribution Drive",
      description: "Distribute emergency food and supplies to flood victims.",
      category: "relief",
      status: "published",
      district: "Itahari",
      location: { address: "Itahari Central", district: "Itahari", lat: 26.66, lng: 87.28 },
      eventDate: "2026-08-15",
      maxVolunteers: 20,
      registeredCount: 2,
      participants: [
        { userId: citizenId, name: demoUsers[2].name, role: "citizen", joinedAt: now },
        { userId: volunteerId, name: demoUsers[3].name, role: "volunteer", joinedAt: now },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `camp-ongoing-${Date.now()}`,
      ngoId: userIds[0],
      ngoName: demoUsers[0].name,
      title: "Community Health Check Camp",
      description: "Free health checkups for flood-affected communities.",
      category: "health",
      status: "ongoing",
      district: "Itahari",
      location: { address: "Ward 5, Itahari", district: "Itahari", lat: 26.67, lng: 87.27 },
      eventDate: "2026-07-20",
      maxVolunteers: 15,
      registeredCount: 2,
      participants: [
        { userId: citizenId, name: demoUsers[2].name, role: "citizen", joinedAt: now },
        { userId: volunteerId, name: demoUsers[3].name, role: "volunteer", joinedAt: now },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `camp-completed-${Date.now()}`,
      ngoId: userIds[0],
      ngoName: demoUsers[0].name,
      title: "Emergency Shelter Setup",
      description: "Set up temporary shelters for displaced families.",
      category: "shelter",
      status: "completed",
      district: "Itahari",
      location: { address: "Ward 2, Itahari", district: "Itahari", lat: 26.64, lng: 87.29 },
      eventDate: "2026-07-10",
      maxVolunteers: 10,
      registeredCount: 2,
      participants: [
        { userId: citizenId, name: demoUsers[2].name, role: "citizen", joinedAt: now },
        { userId: volunteerId, name: demoUsers[3].name, role: "volunteer", joinedAt: now },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `camp-draft-${Date.now()}`,
      ngoId: userIds[0],
      ngoName: demoUsers[0].name,
      title: "Skills Training for Youth",
      description: "Vocational training programme for flood-displaced youth.",
      category: "education",
      status: "draft",
      district: "Itahari",
      location: { address: "Ward 9, Itahari", district: "Itahari", lat: 26.65, lng: 87.26 },
      eventDate: "2026-09-01",
      maxVolunteers: 30,
      registeredCount: 0,
      participants: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  for (const campaign of campaigns) {
    await Campaign.create(campaign).catch(() => {});
  }

  logger.info("[Seed] Demo tasks and campaigns created");
}

const startServer = async () => {
  try {
    validateEnvironment();

    // Start server immediately without waiting for MongoDB connection
    const server = createServer(app);
    realtimeManager.init(server);
    startChangeStreams();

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
        logger.error({ err: mongoError }, "[MongoDB] Background connection error");
      }
    })().catch((err) => logger.error({ err }, "[MongoDB] Startup error"));
  } catch (err) {
    logger.error({ err }, "Failed to start server");
    process.exit(1);
  }
};

startServer();
