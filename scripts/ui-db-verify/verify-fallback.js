const fs = require("fs");
const path = require("path");

const FALLBACK_PATH = path.join(__dirname, "../../artifacts/api-server/data/fallback-storage.json");

function readFallback() {
  if (!fs.existsSync(FALLBACK_PATH)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(FALLBACK_PATH, "utf8"));
}

async function main() {
  const action = process.argv[2] || "stats";
  const data = readFallback();

  if (!data) {
    console.log("Fallback storage file not found or empty");
    console.log("Path:", FALLBACK_PATH);
    return;
  }

  switch (action) {
    case "stats": {
      console.log("Fallback Storage Stats:");
      console.log(`  Requests: ${data.requests?.length || 0}`);
      console.log(`  Campaigns: ${data.campaigns?.length || 0}`);
      console.log(`  Users: ${data.users?.length || 0}`);
      console.log(`  Volunteers: ${data.volunteers?.length || 0}`);
      console.log(`  Notifications: ${data.notifications?.length || 0}`);
      console.log(`  Chat Messages: ${data.chatMessages?.length || 0}`);
      console.log(`  Push Tokens: ${data.pushTokens?.length || 0}`);
      if (data.meta) {
        console.log(`  Last Sync: ${data.meta.lastSync || "never"}`);
        console.log(`  Is Offline: ${data.meta.isOffline}`);
        console.log(`  Queue Length: ${data.meta.queueLength || 0}`);
      }
      break;
    }
    case "list": {
      const collection = process.argv[3] || "requests";
      const items = data[collection] || [];
      console.log(JSON.stringify(items, null, 2));
      console.log(`\nTotal: ${items.length} items in ${collection}`);
      break;
    }
    case "find": {
      const collection = process.argv[3] || "requests";
      const id = process.argv[4];
      if (!id) { console.error("Usage: verify-fallback.js find <collection> <id>"); process.exit(1); }
      const items = data[collection] || [];
      const item = items.find(i => i.id === id);
      if (item) console.log(JSON.stringify(item, null, 2));
      else console.log("Not found in fallback storage");
      break;
    }
    case "snapshot": {
      saveSnapshot("fallback-storage", data);
      break;
    }
    default:
      console.error(`Unknown action: ${action}`);
  }
}

function saveSnapshot(name, data) {
  const dir = path.join(__dirname, "../../docs/ui-tests/web-admin/db-snapshots");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, `${name}.json`);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  console.log(`Snapshot saved: ${filePath}`);
}

main().catch(e => { console.error(e); process.exit(1); });
