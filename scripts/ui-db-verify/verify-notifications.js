const { connect, disconnect, saveSnapshot, getCollection } = require("./db-helper");

async function main() {
  const action = process.argv[2] || "list";
  await connect();

  try {
    switch (action) {
      case "list": {
        const userId = process.argv[3];
        const filter = userId ? { userId } : {};
        const notifs = await getCollection("notifications").find(filter).sort({ createdAt: -1 }).toArray();
        console.log(JSON.stringify(notifs, null, 2));
        console.log(`\nTotal: ${notifs.length} notifications`);
        break;
      }
      case "count-unread": {
        const userId = process.argv[3];
        if (!userId) { console.error("Usage: verify-notifications.js count-unread <userId>"); process.exit(1); }
        const count = await getCollection("notifications").countDocuments({ userId, read: false });
        console.log(`Unread count for ${userId}: ${count}`);
        break;
      }
      case "verify-mark-read": {
        const notifId = process.argv[3];
        if (!notifId) { console.error("Usage: verify-notifications.js verify-mark-read <notifId>"); process.exit(1); }
        const n = await getCollection("notifications").findOne({ id: notifId });
        if (!n) { console.log("FAIL: Notification not found"); process.exit(1); }
        const checks = [];
        checks.push({ name: "read is true", pass: n.read === true });
        const allPass = checks.every(c => c.pass);
        checks.forEach(c => console.log(`  ${c.pass ? "PASS" : "FAIL"}: ${c.name}`));
        console.log(`\nResult: ${allPass ? "ALL PASSED" : "SOME FAILED"}`);
        break;
      }
      case "verify-created": {
        const userId = process.argv[3];
        const type = process.argv[4];
        if (!userId) { console.error("Usage: verify-notifications.js verify-created <userId> [type]"); process.exit(1); }
        const filter = { userId };
        if (type) filter.type = type;
        const n = await getCollection("notifications").findOne(filter, { sort: { createdAt: -1 } });
        if (!n) { console.log("FAIL: Notification not found"); process.exit(1); }
        const checks = [];
        checks.push({ name: "Has id", pass: !!n.id });
        checks.push({ name: "Has userId", pass: n.userId === userId });
        checks.push({ name: "Has title", pass: !!n.title });
        checks.push({ name: "Has message", pass: !!n.message });
        checks.push({ name: "read is false (new)", pass: n.read === false });
        if (type) checks.push({ name: `Type is '${type}'`, pass: n.type === type });
        const allPass = checks.every(c => c.pass);
        checks.forEach(c => console.log(`  ${c.pass ? "PASS" : "FAIL"}: ${c.name}`));
        console.log(`\nResult: ${allPass ? "ALL PASSED" : "SOME FAILED"}`);
        saveSnapshot(`verify-notification-${userId}`, n);
        break;
      }
      case "snapshot": {
        const userId = process.argv[3] || "all";
        const filter = userId !== "all" ? { userId } : {};
        const notifs = await getCollection("notifications").find(filter).sort({ createdAt: -1 }).toArray();
        saveSnapshot(`notifications-${userId}`, notifs);
        console.log(`Snapshot saved for ${notifs.length} notifications`);
        break;
      }
      default:
        console.error(`Unknown action: ${action}`);
    }
  } finally {
    await disconnect();
  }
}

main().catch(e => { console.error(e); process.exit(1); });
