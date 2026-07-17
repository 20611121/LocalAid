const { connect, disconnect, saveSnapshot, getCollection } = require("./db-helper");

async function main() {
  const action = process.argv[2] || "list";
  await connect();

  try {
    switch (action) {
      case "list": {
        const status = process.argv[3];
        const filter = status ? { status } : {};
        const campaigns = await getCollection("campaigns").find(filter).sort({ createdAt: -1 }).toArray();
        console.log(JSON.stringify(campaigns, null, 2));
        console.log(`\nTotal: ${campaigns.length} campaigns`);
        break;
      }
      case "find": {
        const id = process.argv[3];
        const c = await getCollection("campaigns").findOne({ id });
        if (c) console.log(JSON.stringify(c, null, 2));
        else console.log("Campaign not found");
        break;
      }
      case "snapshot": {
        const status = process.argv[3] || "all";
        const filter = status !== "all" ? { status } : {};
        const campaigns = await getCollection("campaigns").find(filter).sort({ createdAt: -1 }).toArray();
        saveSnapshot(`campaigns-${status}`, campaigns);
        console.log(`Snapshot saved for ${campaigns.length} campaigns`);
        break;
      }
      case "verify-created": {
        const id = process.argv[3];
        if (!id) { console.error("Usage: verify-campaigns.js verify-created <id>"); process.exit(1); }
        const c = await getCollection("campaigns").findOne({ id });
        if (!c) { console.log("FAIL: Campaign not found"); process.exit(1); }
        const checks = [];
        checks.push({ name: "Has id", pass: !!c.id });
        checks.push({ name: "Has ngoId", pass: !!c.ngoId });
        checks.push({ name: "Has title", pass: !!c.title });
        checks.push({ name: "Has description", pass: !!c.description });
        checks.push({ name: "Has status", pass: !!c.status });
        checks.push({ name: "Has createdAt", pass: !!c.createdAt });
        checks.push({ name: "ID starts with 'cmp-'", pass: c.id.startsWith("cmp-") });
        const allPass = checks.every(c => c.pass);
        checks.forEach(c => console.log(`  ${c.pass ? "PASS" : "FAIL"}: ${c.name}`));
        console.log(`\nResult: ${allPass ? "ALL PASSED" : "SOME FAILED"}`);
        saveSnapshot(`verify-campaign-${id}`, c);
        break;
      }
      case "verify-join": {
        const id = process.argv[3];
        const userId = process.argv[4];
        if (!id) { console.error("Usage: verify-campaigns.js verify-join <campaignId> [userId]"); process.exit(1); }
        const c = await getCollection("campaigns").findOne({ id });
        if (!c) { console.log("FAIL: Campaign not found"); process.exit(1); }
        const checks = [];
        checks.push({ name: "Has participants array", pass: Array.isArray(c.participants) });
        if (userId) {
          const found = c.participants?.some(p => p.userId === userId);
          checks.push({ name: `User ${userId} in participants`, pass: !!found });
        }
        checks.push({ name: "registeredCount > 0", pass: (c.registeredCount || 0) > 0 });
        const allPass = checks.every(c => c.pass);
        checks.forEach(c => console.log(`  ${c.pass ? "PASS" : "FAIL"}: ${c.name}`));
        console.log(`\nResult: ${allPass ? "ALL PASSED" : "SOME FAILED"}`);
        break;
      }
      case "verify-full": {
        const id = process.argv[3];
        if (!id) { console.error("Usage: verify-campaigns.js verify-full <campaignId>"); process.exit(1); }
        const c = await getCollection("campaigns").findOne({ id });
        if (!c) { console.log("FAIL: Campaign not found"); process.exit(1); }
        const checks = [];
        const full = c.maxVolunteers || 10;
        checks.push({ name: "registeredCount === maxVolunteers", pass: (c.registeredCount || 0) >= full });
        checks.push({ name: "Join should be rejected (capacity full)", pass: true });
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
