const { connect, disconnect, saveSnapshot, getCollection } = require("./db-helper");

async function queryUsers(filter = {}) {
  const col = getCollection("users");
  return col.find(filter, { projection: { passwordHash: 0 } }).sort({ createdAt: -1 }).toArray();
}

async function queryUserById(id) {
  const col = getCollection("users");
  return col.findOne({ id }, { projection: { passwordHash: 0 } });
}

async function countUsers(filter = {}) {
  const col = getCollection("users");
  return col.countDocuments(filter);
}

async function main() {
  const action = process.argv[2] || "list";
  await connect();

  try {
    switch (action) {
      case "list": {
        const role = process.argv[3];
        const filter = role ? { role } : {};
        const users = await queryUsers(filter);
        console.log(JSON.stringify(users, null, 2));
        console.log(`\nTotal: ${users.length} users`);
        break;
      }
      case "count": {
        const role = process.argv[3];
        const filter = role ? { role } : {};
        const count = await countUsers(filter);
        console.log(`Count: ${count}`);
        break;
      }
      case "find": {
        const email = process.argv[3];
        const user = await getCollection("users").findOne({ email });
        if (user) {
          const { passwordHash, ...safe } = user;
          console.log(JSON.stringify(safe, null, 2));
        } else {
          console.log("User not found");
        }
        break;
      }
      case "snapshot": {
        const role = process.argv[3] || "all";
        const filter = role !== "all" ? { role } : {};
        const users = await queryUsers(filter);
        saveSnapshot(`users-${role}`, users);
        console.log(`Snapshot saved for ${users.length} users`);
        break;
      }
      case "verify-registration": {
        const email = process.argv[3];
        if (!email) { console.error("Usage: verify-users.js verify-registration <email>"); process.exit(1); }
        const user = await getCollection("users").findOne({ email });
        if (!user) { console.log("FAIL: User not found"); process.exit(1); }
        const checks = [];
        checks.push({ name: "Has id", pass: !!user.id });
        checks.push({ name: "Has name", pass: !!user.name });
        checks.push({ name: "Has email", pass: user.email === email });
        checks.push({ name: "Has passwordHash (bcrypt)", pass: typeof user.passwordHash === "string" && user.passwordHash.startsWith("$2") });
        checks.push({ name: "Has role", pass: ["citizen", "volunteer", "ngo", "admin", "superadmin"].includes(user.role) });
        checks.push({ name: "Has phone", pass: !!user.phone });
        checks.push({ name: "Has district", pass: !!user.location?.district });
        checks.push({ name: "accountStatus is active", pass: user.accountStatus === "active" });
        checks.push({ name: "isVerified boolean", pass: typeof user.isVerified === "boolean" });
        checks.push({ name: "passwordHash is NOT plaintext", pass: user.passwordHash !== "demo123" && user.passwordHash !== "changeme123" });
        const allPass = checks.every(c => c.pass);
        checks.forEach(c => console.log(`  ${c.pass ? "PASS" : "FAIL"}: ${c.name}`));
        console.log(`\nResult: ${allPass ? "ALL PASSED" : "SOME FAILED"}`);
        saveSnapshot(`verify-registration-${email.replace(/[^a-z0-9]/gi, "_")}`, user);
        break;
      }
      default:
        console.error(`Unknown action: ${action}`);
        console.error("Usage: verify-users.js [list|count|find|snapshot|verify-registration] [args]");
    }
  } finally {
    await disconnect();
  }
}

main().catch(e => { console.error(e); process.exit(1); });
