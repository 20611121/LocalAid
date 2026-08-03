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
  return `${Date.now()}-${(++uidCounter).toString(36)}`;
}

export async function api<T = any>(
  path: string,
  init?: RequestInit,
): Promise<{ status: number; body: T }> {
  const res = await fetch(`${BASE}${path}`, init);
  const body = await res.json().catch(() => ({})) as T;
  return { status: res.status, body };
}

export async function registerUser(acct: {
  name: string;
  email: string;
  password: string;
  role?: string;
  username?: string;
}) {
  return api("/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(acct),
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
    username: `trole-${role}-${s}`.slice(0, 20),
  };
}

export async function setupUser(role: string): Promise<TestUser> {
  const user = makeTestUser(role);
  const reg = await registerUser(user);
  if (reg.status === 201) {
    user.token = reg.body.token;
    user.id = reg.body.user?.id;
  } else if (reg.status === 409) {
    const login = await loginUser(user.email, user.password);
    if (login.status === 200) {
      user.token = login.body.token;
      user.id = login.body.user?.id;
    }
  }
  return user;
}
