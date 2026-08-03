const BASE = process.env.API_BASE_URL || process.env.API_URL || "http://localhost:4000/api";

let failures = 0;
let passes = 0;

function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

async function registerUser(acct) {
  const r = await fetch(`${BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(acct),
  });
  if (r.status === 409) {
    const body = await r.json().catch(() => ({}));
    return body;
  }
  if (r.status !== 201) throw new Error(`Register failed: ${r.status}`);
  return r.json();
}

async function loginUser(email, password) {
  const r = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (r.status !== 200) throw new Error(`Login failed: ${r.status}`);
  return r.json();
}

async function test(label, fn) {
  try {
    await fn();
    passes++;
    console.log(`  PASS  ${label}`);
  } catch (e) {
    failures++;
    console.log(`  FAIL  ${label}: ${e.message}`);
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg);
}

async function main() {
  console.log(`\nIntegration testing ${BASE}\n`);

  // --- Setup: register test accounts with stable emails ---
  const PFX = "integ";
  const accounts = [
    { name: "Integ Citizen", email: `${PFX}-citizen@localaid-test.com`, password: "test1234", role: "citizen" },
    { name: "Integ Volunteer 1", email: `${PFX}-vol1@localaid-test.com`, password: "test1234", role: "volunteer" },
    { name: "Integ Volunteer 2", email: `${PFX}-vol2@localaid-test.com`, password: "test1234", role: "volunteer" },
    { name: "Integ NGO", email: `${PFX}-ngo@localaid-test.com`, password: "test1234", role: "ngo" },
    { name: "Integ Admin", email: `${PFX}-admin@localaid-test.com`, password: "test1234", role: "admin" },
  ];

  for (const acct of accounts) {
    await registerUser(acct);
  }

  // Login all accounts
  const citizenLogin = await loginUser(`${PFX}-citizen@localaid-test.com`, "test1234");
  const vol1Login = await loginUser(`${PFX}-vol1@localaid-test.com`, "test1234");
  const vol2Login = await loginUser(`${PFX}-vol2@localaid-test.com`, "test1234");
  const ngoLogin = await loginUser(`${PFX}-ngo@localaid-test.com`, "test1234");
  const adminLogin = await loginUser(`${PFX}-admin@localaid-test.com`, "test1234");

  const citizenToken = citizenLogin.token;
  const vol1Token = vol1Login.token;
  const vol2Token = vol2Login.token;
  const ngoToken = ngoLogin.token;
  const adminToken = adminLogin.token;

  assert(citizenToken, "citizen login failed");
  assert(vol1Token, "vol1 login failed");
  assert(vol2Token, "vol2 login failed");
  assert(ngoToken, "ngo login failed");
  assert(adminToken, "admin login failed");

  // Get actual user IDs from login
  const vol1Id = vol1Login.user.id;
  const vol2Id = vol2Login.user.id;
  assert(vol1Id, "vol1 user ID missing");
  assert(vol2Id, "vol2 user ID missing");

  // =========================================================================
  // 1. ROLE-BASED AUTHORIZATION (RBAC)
  // =========================================================================
  console.log("--- Role-Based Authorization ---");

  await test("Citizen token rejected from POST /campaigns (403)", async () => {
    const r = await fetch(`${BASE}/campaigns`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeader(citizenToken) },
      body: JSON.stringify({ title: "Test", description: "Test", category: "welfare", district: "Kathmandu" }),
    });
    assert(r.status === 403, `Expected 403, got ${r.status}`);
  });

  await test("Citizen token rejected from GET /admin/campaign-participants (403)", async () => {
    const r = await fetch(`${BASE}/admin/campaign-participants`, {
      headers: authHeader(citizenToken),
    });
    assert(r.status === 403, `Expected 403, got ${r.status}`);
  });

  await test("Citizen token rejected from GET /admin/request-engagement (403)", async () => {
    const r = await fetch(`${BASE}/admin/request-engagement`, {
      headers: authHeader(citizenToken),
    });
    assert(r.status === 403, `Expected 403, got ${r.status}`);
  });

  await test("Citizen token rejected from GET /admin/tasks/stats (403)", async () => {
    const r = await fetch(`${BASE}/admin/tasks/stats`, {
      headers: authHeader(citizenToken),
    });
    assert(r.status === 403, `Expected 403, got ${r.status}`);
  });

  await test("Citizen token rejected from GET /admin/tasks/completion-metrics (403)", async () => {
    const r = await fetch(`${BASE}/admin/tasks/completion-metrics`, {
      headers: authHeader(citizenToken),
    });
    assert(r.status === 403, `Expected 403, got ${r.status}`);
  });

  await test("Volunteer token rejected from POST /campaigns (403)", async () => {
    const r = await fetch(`${BASE}/campaigns`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeader(vol1Token) },
      body: JSON.stringify({ title: "Test", description: "Test", category: "welfare", district: "Kathmandu" }),
    });
    assert(r.status === 403, `Expected 403, got ${r.status}`);
  });

  await test("NGO token accepted for POST /campaigns (201)", async () => {
    const r = await fetch(`${BASE}/campaigns`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeader(ngoToken) },
      body: JSON.stringify({ title: "NGO Campaign RBAC", description: "Test", category: "welfare", district: "Kathmandu" }),
    });
    assert(r.status === 201, `Expected 201, got ${r.status}`);
  });

  await test("No token → GET /requests returns 401", async () => {
    const r = await fetch(`${BASE}/requests`);
    assert(r.status === 401, `Expected 401, got ${r.status}`);
  });

  // =========================================================================
  // 2. FULL REQUEST LIFECYCLE: submitted → accepted → in_progress → completed → FINISHED
  // =========================================================================
  console.log("\n--- Full Request Lifecycle ---");

  let requestId;

  await test("Citizen creates a request → status=submitted, timeline has 1 entry", async () => {
    const r = await fetch(`${BASE}/requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeader(citizenToken) },
      body: JSON.stringify({ title: "Lifecycle Test", description: "Full lifecycle", category: "medical" }),
    });
    assert(r.status === 201, `Expected 201, got ${r.status}`);
    const body = await r.json();
    requestId = body.id;
    assert(body.status === "submitted", `Expected status=submitted, got ${body.status}`);
    assert(Array.isArray(body.timeline), "timeline should be an array");
    assert(body.timeline.length === 1, `Expected timeline length 1, got ${body.timeline.length}`);
    assert(body.timeline[0].status === "submitted", "First entry should be submitted");
  });

  await test("Volunteer accepts → status=accepted, timeline has 2 entries", async () => {
    assert(requestId, "No requestId");
    const r = await fetch(`${BASE}/requests/${requestId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeader(vol1Token) },
      body: JSON.stringify({ status: "accepted", assignedVolunteerId: vol1Id }),
    });
    assert(r.status === 200, `Expected 200, got ${r.status}`);
    const body = await r.json();
    assert(body.status === "accepted", `Expected status=accepted, got ${body.status}`);
    assert(body.timeline.length === 2, `Expected timeline length 2, got ${body.timeline.length}`);
    assert(body.timeline[1].status === "accepted", "Second entry should be accepted");
  });

  await test("Volunteer updates to in_progress → timeline has 3 entries", async () => {
    const r = await fetch(`${BASE}/requests/${requestId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeader(vol1Token) },
      body: JSON.stringify({ status: "in_progress" }),
    });
    assert(r.status === 200, `Expected 200, got ${r.status}`);
    const body = await r.json();
    assert(body.status === "in_progress", `Expected in_progress, got ${body.status}`);
    assert(body.timeline.length === 3, `Expected timeline length 3, got ${body.timeline.length}`);
  });

  await test("Volunteer completes → status=completed, timeline has 4 entries", async () => {
    const r = await fetch(`${BASE}/requests/${requestId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeader(vol1Token) },
      body: JSON.stringify({ status: "completed" }),
    });
    assert(r.status === 200, `Expected 200, got ${r.status}`);
    const body = await r.json();
    assert(body.status === "completed", `Expected completed, got ${body.status}`);
    assert(body.timeline.length === 4, `Expected timeline length 4, got ${body.timeline.length}`);
    assert(body.timeline[3].status === "completed", "Fourth entry should be completed");
  });

  await test("Request finalized to FINISHED → timeline has 5 entries", async () => {
    const r = await fetch(`${BASE}/requests/${requestId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeader(citizenToken) },
      body: JSON.stringify({ status: "FINISHED" }),
    });
    assert(r.status === 200, `Expected 200, got ${r.status}`);
    const body = await r.json();
    assert(body.status === "FINISHED", `Expected FINISHED, got ${body.status}`);
    assert(body.timeline.length === 5, `Expected timeline length 5, got ${body.timeline.length}`);
    assert(body.timeline[4].status === "FINISHED", "Fifth entry should be FINISHED");
  });

  // =========================================================================
  // 3. VOLUNTEER-ASSIGNMENT RACE CONDITION
  // =========================================================================
  console.log("\n--- Volunteer-Assignment Race Condition ---");

  let raceRequestId;

  await test("Citizen creates a submitted request for race test", async () => {
    const r = await fetch(`${BASE}/requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeader(citizenToken) },
      body: JSON.stringify({ title: "Race Condition Test", description: "Concurrent accept", category: "emergency" }),
    });
    assert(r.status === 201, `Expected 201, got ${r.status}`);
    const body = await r.json();
    raceRequestId = body.id;
    assert(body.status === "submitted", "Request should be submitted");
  });

  await test("Two concurrent accept requests → exactly one 200 and one 409", async () => {
    assert(raceRequestId, "No raceRequestId");
    const payload1 = { status: "accepted", assignedVolunteerId: vol1Id };
    const payload2 = { status: "accepted", assignedVolunteerId: vol2Id };

    const [r1, r2] = await Promise.all([
      fetch(`${BASE}/requests/${raceRequestId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeader(vol1Token) },
        body: JSON.stringify(payload1),
      }),
      fetch(`${BASE}/requests/${raceRequestId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeader(vol2Token) },
        body: JSON.stringify(payload2),
      }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    assert(
      statuses[0] === 200 && statuses[1] === 409,
      `Expected one 200 and one 409, got ${r1.status} and ${r2.status}`
    );

    // Verify winner from the successful PUT response body
    const winnerBody = r1.status === 200 ? await r1.json() : await r2.json();
    const assigned = winnerBody.assignedVolunteerId;
    assert(
      assigned === vol1Id || assigned === vol2Id,
      `Expected vol1 or vol2 assigned, got "${assigned}"`
    );
    assert(winnerBody.status === "accepted", `Expected accepted status, got ${winnerBody.status}`);
    assert(winnerBody.timeline.length === 2, `Expected timeline length 2, got ${winnerBody.timeline.length}`);
  });

  await test("Losing volunteer cannot re-accept (already assigned)", async () => {
    // Determine who lost by checking the list endpoint
    const listRes = await fetch(`${BASE}/requests?limit=50`, {
      headers: authHeader(citizenToken),
    });
    const listBody = await listRes.json();
    const raceReq = (listBody.data || []).find(r => r.id === raceRequestId);
    assert(raceReq, "Race request not found in list");
    const winner = raceReq.assignedVolunteerId;
    const loserId = winner === vol1Id ? vol2Id : vol1Id;
    const loserToken = winner === vol1Id ? vol2Token : vol1Token;

    const r = await fetch(`${BASE}/requests/${raceRequestId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeader(loserToken) },
      body: JSON.stringify({ status: "accepted", assignedVolunteerId: loserId }),
    });
    assert(r.status === 409 || r.status === 403, `Expected 409 or 403, got ${r.status}`);
  });

  // =========================================================================
  // 4. CAMPAIGN JOIN AT CAPACITY
  // =========================================================================
  console.log("\n--- Campaign Join at Capacity ---");

  let capacityCampaignId;

  await test("NGO creates campaign with maxVolunteers=1", async () => {
    const r = await fetch(`${BASE}/campaigns`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeader(ngoToken) },
      body: JSON.stringify({
        title: "Capacity Test Campaign",
        description: "Max 1 volunteer",
        category: "welfare",
        district: "Kathmandu",
        maxVolunteers: 1,
        status: "published",
      }),
    });
    assert(r.status === 201, `Expected 201, got ${r.status}`);
    const body = await r.json();
    capacityCampaignId = body.id;
  });

  await test("First volunteer joins → 200 success", async () => {
    assert(capacityCampaignId, "No campaign ID");
    const r = await fetch(`${BASE}/campaigns/${capacityCampaignId}/join`, {
      method: "POST",
      headers: authHeader(vol1Token),
    });
    assert(r.status === 200, `Expected 200, got ${r.status}`);
    const body = await r.json();
    assert(body.message, "Should have success message");
  });

  await test("Second volunteer joins → 409 (campaign full)", async () => {
    const r = await fetch(`${BASE}/campaigns/${capacityCampaignId}/join`, {
      method: "POST",
      headers: authHeader(vol2Token),
    });
    assert(r.status === 409, `Expected 409, got ${r.status}`);
    const body = await r.json();
    assert(body.error, "Should have error message");
  });

  await test("Same volunteer joins again → 409 (already joined)", async () => {
    const r = await fetch(`${BASE}/campaigns/${capacityCampaignId}/join`, {
      method: "POST",
      headers: authHeader(vol1Token),
    });
    assert(r.status === 409, `Expected 409, got ${r.status}`);
    const body = await r.json();
    assert(
      body.error.toLowerCase().includes("already"),
      `Expected 'already' in error, got: ${body.error}`
    );
  });

  // =========================================================================
  // 5. DASHBOARD ACCESS
  // =========================================================================
  console.log("\n--- Dashboard Access ---");

  await test("Citizen can access GET /dashboard (returns citizen-specific shape)", async () => {
    const r = await fetch(`${BASE}/dashboard`, { headers: authHeader(citizenToken) });
    assert(r.status === 200, `Expected 200, got ${r.status}`);
    const body = await r.json();
    assert("myRequests" in body, "Citizen dashboard should have myRequests field");
    assert("myPending" in body, "Citizen dashboard should have myPending field");
    assert("myResolved" in body, "Citizen dashboard should have myResolved field");
  });

  await test("Volunteer can access GET /dashboard (returns volunteer-specific shape)", async () => {
    const r = await fetch(`${BASE}/dashboard`, { headers: authHeader(vol1Token) });
    assert(r.status === 200, `Expected 200, got ${r.status}`);
    const body = await r.json();
    assert("myActiveTasks" in body, "Volunteer dashboard should have myActiveTasks");
    assert("myCompletedTasks" in body, "Volunteer dashboard should have myCompletedTasks");
  });

  await test("Admin can access GET /dashboard (returns admin-specific shape)", async () => {
    const r = await fetch(`${BASE}/dashboard`, { headers: authHeader(adminToken) });
    assert(r.status === 200, `Expected 200, got ${r.status}`);
    const body = await r.json();
    assert("totalUsers" in body, "Admin dashboard should have totalUsers");
    assert("totalRequests" in body, "Admin dashboard should have totalRequests");
  });

  await test("Unauthenticated GET /dashboard → 401", async () => {
    const r = await fetch(`${BASE}/dashboard`);
    assert(r.status === 401, `Expected 401, got ${r.status}`);
  });

  // =========================================================================
  console.log(`\n${passes} passed, ${failures} failed\n`);
  if (failures) process.exitCode = 1;
}

main().catch((e) => {
  console.error(`FATAL: ${e.message}`);
  process.exitCode = 1;
});
