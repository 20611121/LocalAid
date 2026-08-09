import { describe, it, expect, beforeAll } from "vitest";
import {
  api,
  setupUser,
  jsonHeaders,
  uniqueSuffix,
  uniquePhone,
  type TestUser,
} from "../helpers.js";

describe("Users Routes", () => {
  let superadmin: TestUser;
  let admin: TestUser;
  let citizen: TestUser;
  let suspendedUserId: string;

  beforeAll(async () => {
    superadmin = await setupUser("superadmin");
    admin = await setupUser("admin");
    citizen = await setupUser("citizen");
  });

  describe("GET /api/users", () => {
    it("returns 200 with user list for admin", async () => {
      const { status, body } = await api("/users", {
        headers: jsonHeaders(admin.token),
      });

      expect(status).toBe(200);
      expect(body.data).toBeDefined();
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.meta).toBeDefined();
      expect(body.meta.total).toBeGreaterThanOrEqual(1);
    });

    it("returns 200 with user list for superadmin", async () => {
      const { status, body } = await api("/users", {
        headers: jsonHeaders(superadmin.token),
      });

      expect(status).toBe(200);
      expect(Array.isArray(body.data)).toBe(true);
    });

    it("returns 401 without token", async () => {
      const { status } = await api("/users");
      expect(status).toBe(401);
    });

    it("returns 403 for citizen role", async () => {
      const { status } = await api("/users", {
        headers: jsonHeaders(citizen.token),
      });
      expect(status).toBe(403);
    });

    it("supports pagination via query params", async () => {
      const { status, body } = await api("/users?limit=1&page=1", {
        headers: jsonHeaders(admin.token),
      });

      expect(status).toBe(200);
      expect(body.data.length).toBeLessThanOrEqual(1);
      expect(body.meta.limit).toBe(1);
      expect(body.meta.page).toBe(1);
    });

    it("supports role filter", async () => {
      const { status, body } = await api("/users?role=citizen", {
        headers: jsonHeaders(admin.token),
      });

      expect(status).toBe(200);
      expect(body.data).toBeDefined();
      if (body.data.length > 0) {
        expect(body.data.every((u: any) => u.role === "citizen")).toBe(true);
      }
    });
  });

  describe("GET /api/users/profile", () => {
    it("returns 200 with own profile for authenticated user", async () => {
      const { status, body } = await api("/users/profile", {
        headers: jsonHeaders(citizen.token),
      });

      expect(status).toBe(200);
      expect(body.email).toBeDefined();
      expect(body.role).toBe("citizen");
    });

    it("returns 401 without token", async () => {
      const { status } = await api("/users/profile");
      expect(status).toBe(401);
    });
  });

  describe("GET /api/users/:id", () => {
    it("returns 200 for a valid user id", async () => {
      const { status: profileStatus, body: profile } = await api(
        "/users/profile",
        { headers: jsonHeaders(citizen.token) },
      );
      if (profileStatus !== 200 || !profile.id) return;

      const { status, body } = await api(`/users/${profile.id}`, {
        headers: jsonHeaders(citizen.token),
      });

      expect(status).toBe(200);
      expect(body.id).toBe(profile.id);
      expect(body.passwordHash).toBeUndefined();
    });

    it("returns 404 for nonexistent user id", async () => {
      const { status } = await api("/users/usr-nonexistent-99999", {
        headers: jsonHeaders(admin.token),
      });
      expect(status).toBe(404);
    });
  });

  describe("POST /api/users (admin create)", () => {
    it("returns 201 for superadmin creating a user", async () => {
      const s = uniqueSuffix();
      const { status, body } = await api("/users", {
        method: "POST",
        headers: jsonHeaders(superadmin.token),
        body: JSON.stringify({
          name: `Admin Created User ${s}`,
          email: `admin-created-${s}@localaid-test.com`,
          password: "test123456",
          role: "volunteer",
          phone: uniquePhone(),
        }),
      });

      expect(status).toBe(201);
      expect(body.id).toBeDefined();
      expect(body.email).toBe(`admin-created-${s}@localaid-test.com`);
      expect(body.role).toBe("volunteer");
      expect(body.passwordHash).toBeUndefined();
    });

    it("returns 403 for admin (non-superadmin) creating a user", async () => {
      const s = uniqueSuffix();
      const { status } = await api("/users", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          name: `Should Fail ${s}`,
          email: `should-fail-${s}@localaid-test.com`,
          role: "citizen",
        }),
      });

      expect(status).toBe(403);
    });

    it("returns 403 for citizen creating a user", async () => {
      const s = uniqueSuffix();
      const { status } = await api("/users", {
        method: "POST",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({
          name: `Citizen Fail ${s}`,
          email: `citizen-fail-${s}@localaid-test.com`,
          role: "citizen",
        }),
      });

      expect(status).toBe(403);
    });

    it("returns 401 without token", async () => {
      const { status } = await api("/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "No Auth",
          email: "no-auth@test.com",
          role: "citizen",
        }),
      });

      expect(status).toBe(401);
    });

    it("returns 400 for missing required fields", async () => {
      const { status } = await api("/users", {
        method: "POST",
        headers: jsonHeaders(superadmin.token),
        body: JSON.stringify({ name: "Missing Email" }),
      });

      expect(status).toBe(400);
    });

    it("returns 409 for duplicate email", async () => {
      const s = uniqueSuffix();
      const email = `dup-create-${s}@localaid-test.com`;

      await api("/users", {
        method: "POST",
        headers: jsonHeaders(superadmin.token),
        body: JSON.stringify({
          name: "First",
          email,
          role: "citizen",
          phone: uniquePhone(),
        }),
      });

      const { status } = await api("/users", {
        method: "POST",
        headers: jsonHeaders(superadmin.token),
        body: JSON.stringify({
          name: "Second",
          email,
          role: "citizen",
          phone: uniquePhone(),
        }),
      });

      expect(status).toBe(409);
    });
  });

  describe("PATCH /api/users/:id/status", () => {
    it("returns 200 for superadmin suspending a user", async () => {
      const s = uniqueSuffix();
      const { body: created } = await api("/users", {
        method: "POST",
        headers: jsonHeaders(superadmin.token),
        body: JSON.stringify({
          name: `Suspend Target ${s}`,
          email: `suspend-target-${s}@localaid-test.com`,
          role: "citizen",
          phone: uniquePhone(),
        }),
      });
      suspendedUserId = created.id;

      const { status, body } = await api(`/users/${suspendedUserId}/status`, {
        method: "PATCH",
        headers: jsonHeaders(superadmin.token),
        body: JSON.stringify({ accountStatus: "suspended" }),
      });

      expect(status).toBe(200);
      expect(body.accountStatus).toBe("suspended");
      expect(body.suspendedBy).toBeDefined();
    });

    it("returns 403 for admin suspending a user", async () => {
      const { status } = await api(`/users/${suspendedUserId}/status`, {
        method: "PATCH",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({ accountStatus: "suspended" }),
      });

      expect(status).toBe(403);
    });

    it("returns 403 for citizen suspending a user", async () => {
      const { status } = await api(`/users/${suspendedUserId}/status`, {
        method: "PATCH",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({ accountStatus: "suspended" }),
      });

      expect(status).toBe(403);
    });

    it("returns 400 for invalid accountStatus value", async () => {
      const { status } = await api(`/users/${suspendedUserId}/status`, {
        method: "PATCH",
        headers: jsonHeaders(superadmin.token),
        body: JSON.stringify({ accountStatus: "invalid_status" }),
      });

      expect(status).toBe(400);
    });

    it("returns 200 when activating a suspended user", async () => {
      const { status, body } = await api(`/users/${suspendedUserId}/status`, {
        method: "PATCH",
        headers: jsonHeaders(superadmin.token),
        body: JSON.stringify({ accountStatus: "active" }),
      });

      expect(status).toBe(200);
      expect(body.accountStatus).toBe("active");
    });

    it("returns 404 for nonexistent user", async () => {
      const { status } = await api("/users/usr-fake-id-99999/status", {
        method: "PATCH",
        headers: jsonHeaders(superadmin.token),
        body: JSON.stringify({ accountStatus: "suspended" }),
      });

      expect(status).toBe(404);
    });
  });

  describe("PUT /api/users/:id (admin update)", () => {
    it("returns 200 for admin updating a user", async () => {
      const { status, body } = await api(`/users/${citizen.id}`, {
        method: "PUT",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({ name: "Updated by Admin" }),
      });

      expect(status).toBe(200);
      expect(body.name).toBe("Updated by Admin");
    });

    it("returns 403 for citizen updating another user", async () => {
      const { status } = await api(`/users/${admin.id}`, {
        method: "PUT",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({ name: "Hacked Name" }),
      });

      expect(status).toBe(403);
    });
  });

  describe("DELETE /api/users/:id", () => {
    it("returns 200 for superadmin deleting a user", async () => {
      const s = uniqueSuffix();
      const { body: created } = await api("/users", {
        method: "POST",
        headers: jsonHeaders(superadmin.token),
        body: JSON.stringify({
          name: `Delete Target ${s}`,
          email: `delete-target-${s}@localaid-test.com`,
          role: "citizen",
          phone: uniquePhone(),
        }),
      });

      const { status, body } = await api(`/users/${created.id}`, {
        method: "DELETE",
        headers: jsonHeaders(superadmin.token),
      });

      expect(status).toBe(200);
      expect(body.message).toBeDefined();
    });

    it("returns 403 for admin deleting a user", async () => {
      const s = uniqueSuffix();
      const { body: created } = await api("/users", {
        method: "POST",
        headers: jsonHeaders(superadmin.token),
        body: JSON.stringify({
          name: `Admin Delete ${s}`,
          email: `admin-del-${s}@localaid-test.com`,
          role: "citizen",
        }),
      });

      const { status } = await api(`/users/${created.id}`, {
        method: "DELETE",
        headers: jsonHeaders(admin.token),
      });

      expect(status).toBe(403);
    });

    it("returns 404 for nonexistent user", async () => {
      const { status } = await api("/users/usr-fake-id-99999", {
        method: "DELETE",
        headers: jsonHeaders(superadmin.token),
      });

      expect(status).toBe(404);
    });
  });
});
