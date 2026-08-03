const BASE = process.env.API_BASE_URL || process.env.API_URL || "http://localhost:4000/api";

const TEST_ACCOUNTS = [
  { name: "Citizen User", email: "citizen@localaid.com", username: "citizen", password: "demo123", role: "citizen" },
  { name: "Volunteer User", email: "volunteer@localaid.com", username: "volunteer", password: "demo123", role: "volunteer" },
  { name: "Admin User", email: "admin@localaid.np", username: "admin", password: "demo123", role: "admin" },
];

async function registerAccounts() {
  for (const acct of TEST_ACCOUNTS) {
    const r = await fetch(`${BASE}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(acct),
    });
    if (r.status === 409) continue;
    if (r.status !== 201) {
      const body = await r.json().catch(() => ({}));
      throw new Error(`Register ${acct.email} failed: ${r.status} ${JSON.stringify(body)}`);
    }
    console.log(`  Registered test account: ${acct.email}`);
  }
}

async function test(label, fn) {
  try {
    await fn();
    console.log(`  PASS  ${label}`);
  } catch (e) {
    console.log(`  FAIL  ${label}: ${e.message}`);
    process.exitCode = 1;
  }
}

async function main() {
  console.log(`\nSmoke testing ${BASE}\n`);

  await test("GET /api/health returns 200", async () => {
    const r = await fetch(`${BASE}/health`);
    const body = await r.json();
    if (r.status !== 200) throw new Error(`Expected 200, got ${r.status}`);
    if (body.status !== "ok") throw new Error(`Expected status ok, got ${body.status}`);
  });

  // Register test accounts (idempotent — 409 means they already exist)
  await test("Register test accounts", async () => {
    await registerAccounts();
  });

  await test("POST /auth/login with valid citizen", async () => {
    const r = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "citizen@localaid.com", password: "demo123" }),
    });
    const body = await r.json();
    if (r.status !== 200) throw new Error(`Expected 200, got ${r.status}: ${JSON.stringify(body)}`);
    if (!body.token) throw new Error("No token in response");
    if (!body.user) throw new Error("No user in response");
    if (body.user.role !== "citizen") throw new Error(`Expected citizen role, got ${body.user.role}`);
  });

  await test("POST /auth/login with valid volunteer", async () => {
    const r = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "volunteer@localaid.com", password: "demo123" }),
    });
    const body = await r.json();
    if (r.status !== 200) throw new Error(`Expected 200, got ${r.status}: ${JSON.stringify(body)}`);
    if (!body.token) throw new Error("No token");
    if (body.user.role !== "volunteer") throw new Error(`Expected volunteer, got ${body.user.role}`);
  });

  await test("POST /auth/login with valid admin", async () => {
    const r = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@localaid.np", password: "demo123" }),
    });
    const body = await r.json();
    if (r.status !== 200) throw new Error(`Expected 200, got ${r.status}: ${JSON.stringify(body)}`);
    if (!body.token) throw new Error("No token");
    if (body.user.role !== "admin") throw new Error(`Expected admin, got ${body.user.role}`);
  });

  await test("POST /auth/login with wrong password rejects", async () => {
    const r = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "citizen@localaid.com", password: "wrongpass" }),
    });
    if (r.status !== 401) throw new Error(`Expected 401, got ${r.status}`);
  });

  await test("POST /auth/login with unknown email rejects", async () => {
    const r = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "nobody@example.com", password: "demo123" }),
    });
    if (r.status !== 401) throw new Error(`Expected 401, got ${r.status}`);
  });

  await test("POST /auth/login with username works", async () => {
    const r = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "citizen", password: "demo123" }),
    });
    const body = await r.json();
    if (r.status !== 200) throw new Error(`Expected 200, got ${r.status}: ${JSON.stringify(body)}`);
    if (!body.token) throw new Error("No token");
  });

  await test("GET /requests requires auth", async () => {
    const r = await fetch(`${BASE}/requests`);
    if (r.status !== 401) throw new Error(`Expected 401, got ${r.status}`);
  });

  await test("GET /requests with token succeeds", async () => {
    const login = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "citizen@localaid.com", password: "demo123" }),
    });
    const { token } = await login.json();
    const r = await fetch(`${BASE}/requests`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (r.status !== 200) throw new Error(`Expected 200, got ${r.status}`);
    const body = await r.json();
    if (!Array.isArray(body.data)) throw new Error("Expected data array");
  });

  console.log(`\n${process.exitCode ? "SOME TESTS FAILED" : "ALL TESTS PASSED"}\n`);
}

main().catch((e) => {
  console.error(`FATAL: ${e.message}`);
  process.exitCode = 1;
});
