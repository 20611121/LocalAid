const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../artifacts/api-server/.env") });

const MONGO_URI = process.env.MONGODB_ATLAS_URI || process.env.MONGODB_URI;
const DB_NAME = "local-aid";

let connected = false;

async function connect() {
  if (connected) return;
  if (!MONGO_URI) {
    console.error("ERROR: No MongoDB URI found in .env");
    process.exit(1);
  }
  await mongoose.connect(MONGO_URI, { dbName: DB_NAME });
  connected = true;
  console.log("Connected to MongoDB Atlas (test/dev cluster)");
}

async function disconnect() {
  if (connected) {
    await mongoose.disconnect();
    connected = false;
  }
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function saveSnapshot(name, data) {
  const dir = path.join(__dirname, "../../docs/ui-tests/web-admin/db-snapshots");
  ensureDir(dir);
  const filePath = path.join(dir, `${name}.json`);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  console.log(`  Snapshot saved: ${filePath}`);
  return filePath;
}

function getCollection(name) {
  return mongoose.connection.db.collection(name);
}

module.exports = { connect, disconnect, saveSnapshot, getCollection, ensureDir };
