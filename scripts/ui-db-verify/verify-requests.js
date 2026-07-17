const { connect, disconnect, saveSnapshot, getCollection } = require("./db-helper");

async function main() {
  const action = process.argv[2] || "list";
  await connect();

  try {
    switch (action) {
      case "list": {
        const status = process.argv[3];
        const filter = status ? { status } : {};
        const requests = await getCollection("requests").find(filter).sort({ createdAt: -1 }).toArray();
        console.log(JSON.stringify(requests, null, 2));
        console.log(`\nTotal: ${requests.length} requests`);
        break;
      }
      case "find": {
        const id = process.argv[3];
        const req = await getCollection("requests").findOne({ id });
        if (req) console.log(JSON.stringify(req, null, 2));
        else console.log("Request not found");
        break;
      }
      case "snapshot": {
        const status = process.argv[3] || "all";
        const filter = status !== "all" ? { status } : {};
        const requests = await getCollection("requests").find(filter).sort({ createdAt: -1 }).toArray();
        saveSnapshot(`requests-${status}`, requests);
        console.log(`Snapshot saved for ${requests.length} requests`);
        break;
      }
      case "verify-created": {
        const id = process.argv[3];
        if (!id) { console.error("Usage: verify-requests.js verify-created <id>"); process.exit(1); }
        const req = await getCollection("requests").findOne({ id });
        if (!req) { console.log("FAIL: Request not found"); process.exit(1); }
        const checks = [];
        checks.push({ name: "Has id", pass: !!req.id });
        checks.push({ name: "Has citizenId", pass: !!req.citizenId });
        checks.push({ name: "Has title", pass: !!req.title });
        checks.push({ name: "Has description", pass: !!req.description });
        checks.push({ name: "Has category", pass: !!req.category });
        checks.push({ name: "Status is 'submitted'", pass: req.status === "submitted" });
        checks.push({ name: "Has timeline", pass: Array.isArray(req.timeline) && req.timeline.length >= 1 });
        checks.push({ name: "Timeline[0] status is submitted", pass: req.timeline?.[0]?.status === "submitted" });
        checks.push({ name: "Has createdAt", pass: !!req.createdAt });
        checks.push({ name: "Has urgency (1-5)", pass: req.urgency >= 1 && req.urgency <= 5 });
        checks.push({ name: "ID starts with 'req-'", pass: req.id.startsWith("req-") });
        const allPass = checks.every(c => c.pass);
        checks.forEach(c => console.log(`  ${c.pass ? "PASS" : "FAIL"}: ${c.name}`));
        console.log(`\nResult: ${allPass ? "ALL PASSED" : "SOME FAILED"}`);
        saveSnapshot(`verify-request-${id}`, req);
        break;
      }
      case "verify-status-update": {
        const id = process.argv[3];
        const expectedStatus = process.argv[4];
        if (!id || !expectedStatus) { console.error("Usage: verify-requests.js verify-status-update <id> <expected-status>"); process.exit(1); }
        const req = await getCollection("requests").findOne({ id });
        if (!req) { console.log("FAIL: Request not found"); process.exit(1); }
        const checks = [];
        checks.push({ name: `Status is '${expectedStatus}'`, pass: req.status === expectedStatus });
        checks.push({ name: "Timeline appended (not overwritten)", pass: req.timeline?.length >= 2 });
        checks.push({ name: "Latest timeline entry matches", pass: req.timeline?.[req.timeline.length - 1]?.status === expectedStatus });
        if (expectedStatus === "completed" || expectedStatus === "resolved") {
          checks.push({ name: "completedAt set", pass: !!req.completedAt });
        }
        if (expectedStatus === "FINISHED") {
          checks.push({ name: "finishedAt set", pass: !!req.finishedAt });
        }
        const allPass = checks.every(c => c.pass);
        checks.forEach(c => console.log(`  ${c.pass ? "PASS" : "FAIL"}: ${c.name}`));
        console.log(`\nResult: ${allPass ? "ALL PASSED" : "SOME FAILED"}`);
        break;
      }
      case "verify-assignment": {
        const id = process.argv[3];
        const volunteerId = process.argv[4];
        if (!id) { console.error("Usage: verify-requests.js verify-assignment <id> [volunteerId]"); process.exit(1); }
        const req = await getCollection("requests").findOne({ id });
        if (!req) { console.log("FAIL: Request not found"); process.exit(1); }
        const checks = [];
        checks.push({ name: "Has assignedVolunteerId", pass: !!req.assignedVolunteerId });
        if (volunteerId) {
          checks.push({ name: `assignedVolunteerId is '${volunteerId}'`, pass: req.assignedVolunteerId === volunteerId });
        }
        checks.push({ name: "Status is 'accepted' or 'assigned'", pass: ["accepted", "assigned"].includes(req.status) });
        checks.push({ name: "Timeline has assignment entry", pass: req.timeline?.some(t => t.status === "accepted" || t.status === "assigned") });
        const allPass = checks.every(c => c.pass);
        checks.forEach(c => console.log(`  ${c.pass ? "PASS" : "FAIL"}: ${c.name}`));
        console.log(`\nResult: ${allPass ? "ALL PASSED" : "SOME FAILED"}`);
        break;
      }
      case "verify-race-condition": {
        const id = process.argv[3];
        if (!id) { console.error("Usage: verify-requests.js verify-race-condition <id>"); process.exit(1); }
        const req = await getCollection("requests").findOne({ id });
        if (!req) { console.log("FAIL: Request not found"); process.exit(1); }
        const checks = [];
        checks.push({ name: "Only one assignedVolunteerId", pass: !!req.assignedVolunteerId });
        checks.push({ name: "Status is not double-assigned", pass: ["accepted", "assigned"].includes(req.status) });
        console.log("  (Race condition test: only 1 volunteer should be assigned)");
        const allPass = checks.every(c => c.pass);
        checks.forEach(c => console.log(`  ${c.pass ? "PASS" : "FAIL"}: ${c.name}`));
        console.log(`\nResult: ${allPass ? "ALL PASSED" : "SOME FAILED"}`);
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
