import { describe, it, expect, beforeAll } from "vitest";
import {
  api,
  registerUser,
  loginUser,
  setupUser,
  jsonHeaders,
  uniqueSuffix,
  dataOf,
} from "../helpers.js";

describe("Auth Routes", () => {
  const suffix = uniqueSuffix();
  const citizenEmail = `auth-citizen-${suffix}@localaid-test.com`;
  const citizenPassword = "TestPass123";
  let citizenToken: string;

  describe("POST /api/auth/register", () => {
    it("returns 201 with token and user for valid data", async () => {
      const { status, body } = await registerUser({
        name: "Auth Test Citizen",
        email: citizenEmail,
        password: citizenPassword,
        role: "citizen",
      });

      expect(status).toBe(201);
      const data = dataOf(body);
      expect(data.token).toBeDefined();
      expect(data.user).toBeDefined();
      expect(data.user.email).toBe(citizenEmail);
      expect(data.user.role).toBe("citizen");
      expect(data.user.id).toBeDefined();
      expect(data.user.passwordHash).toBeUndefined();
      citizenToken = data.token;
    });

    it("returns 409 for duplicate email", async () => {
      const { status, body } = await registerUser({
        name: "Duplicate User",
        email: citizenEmail,
        password: citizenPassword,
        role: "citizen",
      });

      expect(status).toBe(409);
      expect(body.error).toBeDefined();
    });

    it("returns 400 when name is missing", async () => {
      const { status, body } = await api("/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: `no-name-${suffix}@localaid-test.com`,
          password: citizenPassword,
        }),
      });

      expect(status).toBe(400);
      expect(body.error).toBeDefined();
    });

    it("returns 400 when email is invalid", async () => {
      const { status, body } = await registerUser({
        name: "Bad Email",
        email: "not-an-email",
        password: citizenPassword,
      });

      expect(status).toBe(400);
      expect(body.error).toBeDefined();
    });

    it("returns 400 when password is too short", async () => {
      const { status } = await registerUser({
        name: "Short Pass",
        email: `short-pass-${suffix}@localaid-test.com`,
        password: "123",
      });

      expect(status).toBe(400);
    });

    it("returns 400 when email is missing entirely", async () => {
      const { status } = await api("/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "No Email", password: "test123456" }),
      });

      expect(status).toBe(400);
    });

    it("registers a volunteer user successfully", async () => {
      const { status, body } = await registerUser({
        name: "Auth Test Volunteer",
        email: `auth-vol-${suffix}@localaid-test.com`,
        password: citizenPassword,
        role: "volunteer",
      });

      expect(status).toBe(201);
      expect(dataOf(body).user.role).toBe("volunteer");
    });

    it("registers with optional username", async () => {
      const { status, body } = await registerUser({
        name: "Username User",
        email: `auth-uname-${suffix}@localaid-test.com`,
        password: citizenPassword,
        role: "citizen",
        username: `authuname${suffix}`,
      });

      expect(status).toBe(201);
      expect(dataOf(body).user.username).toBe(`authuname${suffix}`);
    });

    it("returns 409 for duplicate username", async () => {
      const uname = `dupuname${suffix}`;
      await registerUser({
        name: "First",
        email: `dup1-${suffix}@localaid-test.com`,
        password: citizenPassword,
        role: "citizen",
        username: uname,
      });

      const { status } = await registerUser({
        name: "Second",
        email: `dup2-${suffix}@localaid-test.com`,
        password: citizenPassword,
        role: "citizen",
        username: uname,
      });

      expect(status).toBe(409);
    });
  });

  describe("POST /api/auth/login", () => {
    it("returns 200 with token and user for valid credentials", async () => {
      const { status, body } = await loginUser(citizenEmail, citizenPassword);

      expect(status).toBe(200);
      const data = dataOf(body);
      expect(data.token).toBeDefined();
      expect(data.user).toBeDefined();
      expect(data.user.email).toBe(citizenEmail);
      expect(data.user.role).toBe("citizen");
      expect(data.user.passwordHash).toBeUndefined();
    });

    it("returns 401 for wrong password", async () => {
      const { status, body } = await loginUser(citizenEmail, "wrongpassword");

      expect(status).toBe(401);
      expect(body.error).toBeDefined();
    });

    it("returns 401 for nonexistent email", async () => {
      const { status } = await loginUser(
        `nonexistent-${suffix}@localaid-test.com`,
        "anything",
      );

      expect(status).toBe(401);
    });

    it("returns 400 when password is missing", async () => {
      const { status } = await api("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: citizenEmail }),
      });

      expect(status).toBe(400);
    });

    it("returns 400 when both email and username are missing", async () => {
      const { status } = await api("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "test123456" }),
      });

      expect(status).toBe(400);
    });

    it("supports login by username", async () => {
      const uname = `loginuname${suffix}`;
      await registerUser({
        name: "Login By Username",
        email: `login-uname-${suffix}@localaid-test.com`,
        password: citizenPassword,
        role: "citizen",
        username: uname,
      });

      const { status, body } = await api("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: uname, password: citizenPassword }),
      });

      expect(status).toBe(200);
      expect(dataOf(body).token).toBeDefined();
    });

    it("returns 401 for wrong username", async () => {
      const { status } = await api("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: "nonexistent_user_xyz",
          password: "test123456",
        }),
      });

      expect(status).toBe(401);
    });
  });

  describe("POST /api/auth/logout", () => {
    it("returns 200 with success message", async () => {
      const { status, body } = await api("/auth/logout", {
        method: "POST",
      });

      expect(status).toBe(200);
      expect(body.message).toBeDefined();
    });
  });

  describe("Token validation", () => {
    it("returns 401 for GET /api/requests without token", async () => {
      const { status } = await api("/requests");
      expect(status).toBe(401);
    });

    it("returns 401 for invalid token format", async () => {
      const { status } = await api("/requests", {
        headers: { Authorization: "Bearer invalid.token.here" },
      });
      expect(status).toBe(401);
    });

    it("returns 200 for GET /api/requests with valid token", async () => {
      const { status } = await api("/requests", {
        headers: { Authorization: `Bearer ${citizenToken}` },
      });
      expect(status).toBe(200);
    });
  });
});
