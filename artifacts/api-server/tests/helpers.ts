import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const BASE = process.env.API_BASE_URL || process.env.API_URL || "http://localhost:4000/api";

export { BASE };

export function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export function jsonHeaders(token?: string) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

let uidCounter = 0;
export function uniqueSuffix() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${(++uidCounter).toString(36)}`;
}

export function uniquePhone() {
  const rand = Math.floor(Math.random() * 90000000) + 10000000;
  return `98${rand}`;
}

export async function api<T = any>(
  path: string,
  init?: RequestInit,
): Promise<{ status: number; body: T }> {
  const res = await fetch(`${BASE}${path}`, init);
  const raw = await res.json().catch(() => ({})) as T & { data?: unknown };
  let body = raw;
  if (raw && typeof raw === "object" && "data" in raw) {
    const data = (raw as any).data;
    if (data && typeof data === "object" && !Array.isArray(data)) {
      body = { ...raw, ...data };
    }
  }
  return { status: res.status, body };
}

export async function registerUser(acct: {
  name: string;
  email: string;
  password: string;
  role?: string;
  username?: string;
  phone?: string;
  district?: string;
}) {
  return api("/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...acct,
      phone: acct.phone || uniquePhone(),
      district: acct.district || "Kathmandu",
    }),
  });
}

export async function loginUser(email: string, password: string) {
  return api("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

export interface TestUser {
  name: string;
  email: string;
  password: string;
  role: string;
  username: string;
  token?: string;
  id?: string;
}

export function makeTestUser(role: string, suffix?: string): TestUser {
  const s = suffix || uniqueSuffix();
  return {
    name: `Test ${role} ${s}`,
    email: `test-${role}-${s}@localaid-test.com`,
    password: "test123456",
    role,
    username: `trole-${role}-${s}`,
  };
}

const DEMO_ACCOUNTS: Record<string, { email: string; password: string }> = {
  superadmin: { email: "super_admin@localaid.np", password: "demo123" },
  admin: { email: "admin@localaid.np", password: "demo123" },
};

export function dataOf(body: any) {
  return body && typeof body === "object" && "data" in body ? body.data : body;
}

const demoTokenCacheFile = path.join(os.tmpdir(), "localaid-demo-tokens.json");

function readDemoTokens(): Record<string, string> {
  try {
    return JSON.parse(fs.readFileSync(demoTokenCacheFile, "utf8")) as Record<string, string>;
  } catch {
    return {};
  }
}

function writeDemoTokens(tokens: Record<string, string>) {
  try {
    const tmp = `${demoTokenCacheFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(tokens));
    fs.renameSync(tmp, demoTokenCacheFile);
  } catch {
    // Cache is best-effort; tests still work without it.
  }
}

async function demoToken(role: string): Promise<string | undefined> {
  const demo = DEMO_ACCOUNTS[role];
  if (!demo) return undefined;

  const cached = readDemoTokens();
  if (cached[demo.email]) return cached[demo.email];

  const login = await loginUser(demo.email, demo.password);
  if (login.status !== 200) return undefined;
  const data = dataOf(login.body);
  if (!data?.token) return undefined;

  cached[demo.email] = data.token;
  writeDemoTokens(cached);
  return data.token;
}

export async function setupUser(role: string): Promise<TestUser> {
  const user = makeTestUser(role);

  // Admin/superadmin accounts can no longer be created via public register.
  // Fall back to the seeded demo accounts used by the running server.
  if (role === "superadmin" || role === "admin") {
    const demo = DEMO_ACCOUNTS[role];
    const token = await demoToken(role);
    if (token) {
      user.token = token;
      const profile = await api("/users/profile", { headers: jsonHeaders(token) });
      if (profile.status === 200) {
        user.id = dataOf(profile.body)?.id;
      }
      user.email = demo.email;
      return user;
    }
  }

  const reg = await registerUser(user);
  if (reg.status === 201) {
    const data = dataOf(reg.body);
    user.token = data?.token;
    user.id = data?.user?.id;
  } else if (reg.status === 409) {
    const login = await loginUser(user.email, user.password);
    if (login.status === 200) {
      const data = dataOf(login.body);
      user.token = data?.token;
      user.id = data?.user?.id;
    }
  }
  return user;
}
