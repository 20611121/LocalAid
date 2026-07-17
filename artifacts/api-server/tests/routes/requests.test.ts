import { describe, it, expect, beforeAll } from "vitest";
import {
  api,
  setupUser,
  jsonHeaders,
  uniqueSuffix,
  type TestUser,
} from "../helpers.js";

describe("Requests Routes", () => {
  let superadmin: TestUser;
  let admin: TestUser;
  let citizen: TestUser;
  let volunteer: TestUser;
  let createdRequestId: string;

  beforeAll(async () => {
    superadmin = await setupUser("superadmin");
    admin = await setupUser("admin");
    citizen = await setupUser("citizen");
    volunteer = await setupUser("volunteer");
  });

  describe("GET /api/requests", () => {
    it("returns 401 without token", async () => {
      const { status } = await api("/requests");
      expect(status).toBe(401);
    });

    it("returns 200 with request list for authenticated user", async () => {
      const { status, body } = await api("/requests", {
        headers: jsonHeaders(citizen.token),
      });

      expect(status).toBe(200);
      expect(body.data).toBeDefined();
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.meta).toBeDefined();
    });

    it("returns 200 for admin", async () => {
      const { status, body } = await api("/requests", {
        headers: jsonHeaders(admin.token),
      });

      expect(status).toBe(200);
      expect(Array.isArray(body.data)).toBe(true);
    });

    it("returns 200 for superadmin", async () => {
      const { status } = await api("/requests", {
        headers: jsonHeaders(superadmin.token),
      });

      expect(status).toBe(200);
    });

    it("supports pagination", async () => {
      const { status, body } = await api("/requests?limit=1&page=1", {
        headers: jsonHeaders(citizen.token),
      });

      expect(status).toBe(200);
      expect(body.data.length).toBeLessThanOrEqual(1);
      expect(body.meta.limit).toBe(1);
    });

    it("supports status filter", async () => {
      const { status, body } = await api("/requests?status=submitted", {
        headers: jsonHeaders(admin.token),
      });

      expect(status).toBe(200);
      expect(Array.isArray(body.data)).toBe(true);
    });
  });

  describe("POST /api/requests", () => {
    it("returns 201 for citizen creating a request", async () => {
      const s = uniqueSuffix();
      const { status, body } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({
          title: `Test Request ${s}`,
          description: "This is a test request for integration testing",
          category: "medical",
          urgency: 3,
        }),
      });

      expect(status).toBe(201);
      expect(body.id).toBeDefined();
      expect(body.title).toBe(`Test Request ${s}`);
      expect(body.status).toBe("submitted");
      expect(body.citizenId).toBe(citizen.id);
      expect(body.timeline).toBeDefined();
      expect(body.timeline.length).toBe(1);
      createdRequestId = body.id;
    });

    it("returns 201 for NGO creating a request", async () => {
      const s = uniqueSuffix();
      const { status, body } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          title: `NGO Request ${s}`,
          description: "NGO created request",
          category: "welfare",
        }),
      });

      expect(status).toBe(201);
      expect(body.id).toBeDefined();
    });

    it("returns 403 for volunteer creating a request", async () => {
      const { status } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(volunteer.token),
        body: JSON.stringify({
          title: "Volunteer Should Fail",
          description: "Volunteers cannot create",
          category: "other",
        }),
      });

      expect(status).toBe(403);
    });

    it("returns 401 without token", async () => {
      const { status } = await api("/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "No Auth",
          description: "Should fail",
          category: "other",
        }),
      });

      expect(status).toBe(401);
    });

    it("returns 400 for missing title", async () => {
      const { status } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({
          description: "Missing title",
          category: "other",
        }),
      });

      expect(status).toBe(400);
    });

    it("returns 400 for missing description", async () => {
      const { status } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({
          title: "Missing description",
          category: "other",
        }),
      });

      expect(status).toBe(400);
    });

    it("returns 400 for missing category", async () => {
      const { status } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({
          title: "Missing category",
          description: "Has description",
        }),
      });

      expect(status).toBe(400);
    });
  });

  describe("GET /api/requests/:id", () => {
    it("returns 200 for existing request", async () => {
      if (!createdRequestId) return;

      const { status, body } = await api(`/requests/${createdRequestId}`, {
        headers: jsonHeaders(citizen.token),
      });

      expect(status).toBe(200);
      expect(body.id).toBe(createdRequestId);
    });

    it("returns 404 for nonexistent request", async () => {
      const { status } = await api("/requests/req-nonexistent-99999", {
        headers: jsonHeaders(citizen.token),
      });

      expect(status).toBe(404);
    });
  });

  describe("PUT /api/requests/:id", () => {
    let updateRequestId: string;

    beforeAll(async () => {
      const s = uniqueSuffix();
      const { body } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({
          title: `Update Test ${s}`,
          description: "Will be updated",
          category: "education",
        }),
      });
      updateRequestId = body.id;
    });

    it("returns 200 when citizen updates own request", async () => {
      const { status, body } = await api(`/requests/${updateRequestId}`, {
        method: "PUT",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({ description: "Updated description" }),
      });

      expect(status).toBe(200);
      expect(body.description).toBe("Updated description");
    });

    it("returns 200 when volunteer accepts a submitted request", async () => {
      const s = uniqueSuffix();
      const { body: req } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({
          title: `Accept Test ${s}`,
          description: "Will be accepted by volunteer",
          category: "medical",
        }),
      });

      const { status, body } = await api(`/requests/${req.id}`, {
        method: "PUT",
        headers: jsonHeaders(volunteer.token),
        body: JSON.stringify({
          status: "accepted",
          assignedVolunteerId: volunteer.id,
        }),
      });

      expect(status).toBe(200);
      expect(body.status).toBe("accepted");
      expect(body.assignedVolunteerId).toBe(volunteer.id);
      expect(body.timeline.length).toBe(2);
    });

    it("returns 200 when status transitions through lifecycle", async () => {
      const s = uniqueSuffix();
      const { body: req } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({
          title: `Lifecycle ${s}`,
          description: "Full lifecycle test",
          category: "medical",
        }),
      });

      // accepted
      const { body: accepted } = await api(`/requests/${req.id}`, {
        method: "PUT",
        headers: jsonHeaders(volunteer.token),
        body: JSON.stringify({
          status: "accepted",
          assignedVolunteerId: volunteer.id,
        }),
      });
      expect(accepted.status).toBe("accepted");

      // in_progress
      const { body: inProgress } = await api(`/requests/${req.id}`, {
        method: "PUT",
        headers: jsonHeaders(volunteer.token),
        body: JSON.stringify({ status: "in_progress" }),
      });
      expect(inProgress.status).toBe("in_progress");
      expect(inProgress.timeline.length).toBe(3);

      // completed
      const { body: completed } = await api(`/requests/${req.id}`, {
        method: "PUT",
        headers: jsonHeaders(volunteer.token),
        body: JSON.stringify({ status: "completed" }),
      });
      expect(completed.status).toBe("completed");
      expect(completed.timeline.length).toBe(4);

      // FINISHED by citizen
      const { body: finished } = await api(`/requests/${req.id}`, {
        method: "PUT",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({ status: "FINISHED" }),
      });
      expect(finished.status).toBe("FINISHED");
      expect(finished.timeline.length).toBe(5);
    });

    it("returns 403 when citizen updates another user's request", async () => {
      const s = uniqueSuffix();
      const { body: req } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          title: `Other Request ${s}`,
          description: "Owned by admin",
          category: "other",
        }),
      });

      const { status } = await api(`/requests/${req.id}`, {
        method: "PUT",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({ description: "Hacked" }),
      });

      expect(status).toBe(403);
    });

    it("returns 404 for nonexistent request", async () => {
      const { status } = await api("/requests/req-fake-99999", {
        method: "PUT",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({ description: "Nope" }),
      });

      expect(status).toBe(404);
    });
  });

  describe("DELETE /api/requests/:id", () => {
    let deleteRequestId: string;

    beforeAll(async () => {
      const s = uniqueSuffix();
      const { body } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({
          title: `Delete Test ${s}`,
          description: "Will be deleted",
          category: "other",
        }),
      });
      deleteRequestId = body.id;
    });

    it("returns 200 for superadmin deleting a request", async () => {
      const { status, body } = await api(`/requests/${deleteRequestId}`, {
        method: "DELETE",
        headers: jsonHeaders(superadmin.token),
      });

      expect(status).toBe(200);
      expect(body.message).toBeDefined();
    });

    it("returns 403 for admin trying to delete", async () => {
      const s = uniqueSuffix();
      const { body: req } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({
          title: `Admin Del Fail ${s}`,
          description: "Admin cannot delete",
          category: "other",
        }),
      });

      const { status } = await api(`/requests/${req.id}`, {
        method: "DELETE",
        headers: jsonHeaders(admin.token),
      });

      expect(status).toBe(403);
    });

    it("returns 403 for citizen trying to delete", async () => {
      const s = uniqueSuffix();
      const { body: req } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({
          title: `Citizen Del Fail ${s}`,
          description: "Citizen cannot delete",
          category: "other",
        }),
      });

      const { status } = await api(`/requests/${req.id}`, {
        method: "DELETE",
        headers: jsonHeaders(citizen.token),
      });

      expect(status).toBe(403);
    });

    it("returns 403 for volunteer trying to delete", async () => {
      const s = uniqueSuffix();
      const { body: req } = await api("/requests", {
        method: "POST",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({
          title: `Vol Del Fail ${s}`,
          description: "Volunteer cannot delete",
          category: "other",
        }),
      });

      const { status } = await api(`/requests/${req.id}`, {
        method: "DELETE",
        headers: jsonHeaders(volunteer.token),
      });

      expect(status).toBe(403);
    });

    it("returns 404 for already deleted request", async () => {
      const { status } = await api(`/requests/${deleteRequestId}`, {
        method: "DELETE",
        headers: jsonHeaders(superadmin.token),
      });

      expect(status).toBe(404);
    });
  });
});
