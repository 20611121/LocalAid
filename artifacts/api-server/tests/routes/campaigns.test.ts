import { describe, it, expect, beforeAll } from "vitest";
import {
  api,
  setupUser,
  jsonHeaders,
  uniqueSuffix,
  type TestUser,
} from "../helpers.js";

describe("Campaigns Routes", () => {
  let superadmin: TestUser;
  let admin: TestUser;
  let citizen: TestUser;
  let volunteer: TestUser;
  let createdCampaignId: string;

  beforeAll(async () => {
    superadmin = await setupUser("superadmin");
    admin = await setupUser("admin");
    citizen = await setupUser("citizen");
    volunteer = await setupUser("volunteer");
  });

  describe("GET /api/campaigns", () => {
    it("returns 401 without token", async () => {
      const { status } = await api("/campaigns");
      expect(status).toBe(401);
    });

    it("returns 200 with campaign list for authenticated user", async () => {
      const { status, body } = await api("/campaigns", {
        headers: jsonHeaders(citizen.token),
      });

      expect(status).toBe(200);
      expect(body.data).toBeDefined();
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.meta).toBeDefined();
    });

    it("returns 200 for admin", async () => {
      const { status } = await api("/campaigns", {
        headers: jsonHeaders(admin.token),
      });

      expect(status).toBe(200);
    });

    it("returns 200 for superadmin", async () => {
      const { status } = await api("/campaigns", {
        headers: jsonHeaders(superadmin.token),
      });

      expect(status).toBe(200);
    });

    it("supports pagination", async () => {
      const { status, body } = await api("/campaigns?limit=1&page=1", {
        headers: jsonHeaders(citizen.token),
      });

      expect(status).toBe(200);
      expect(body.data.length).toBeLessThanOrEqual(1);
      expect(body.meta.limit).toBe(1);
    });

    it("supports status filter", async () => {
      const { status, body } = await api("/campaigns?status=published", {
        headers: jsonHeaders(citizen.token),
      });

      expect(status).toBe(200);
      expect(Array.isArray(body.data)).toBe(true);
    });
  });

  describe("GET /api/campaigns/:id", () => {
    it("returns 200 for existing campaign", async () => {
      if (!createdCampaignId) return;

      const { status, body } = await api(`/campaigns/${createdCampaignId}`, {
        headers: jsonHeaders(citizen.token),
      });

      expect(status).toBe(200);
      expect(body.id).toBe(createdCampaignId);
    });

    it("returns 404 for nonexistent campaign", async () => {
      const { status } = await api("/campaigns/cmp-nonexistent-99999", {
        headers: jsonHeaders(citizen.token),
      });

      expect(status).toBe(404);
    });
  });

  describe("POST /api/campaigns", () => {
    it("returns 201 for admin creating a campaign", async () => {
      const s = uniqueSuffix();
      const { status, body } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          title: `Admin Campaign ${s}`,
          description: "Campaign created by admin",
          category: "welfare",
          district: "Kathmandu",
          status: "published",
          maxVolunteers: 10,
        }),
      });

      expect(status).toBe(201);
      expect(body.id).toBeDefined();
      expect(body.title).toBe(`Admin Campaign ${s}`);
      expect(body.status).toBe("published");
      expect(body.ngoId).toBeDefined();
      createdCampaignId = body.id;
    });

    it("returns 201 for superadmin creating a campaign", async () => {
      const s = uniqueSuffix();
      const { status, body } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(superadmin.token),
        body: JSON.stringify({
          title: `Superadmin Campaign ${s}`,
          description: "Campaign created by superadmin",
          category: "education",
          district: "Lalitpur",
        }),
      });

      expect(status).toBe(201);
      expect(body.id).toBeDefined();
    });

    it("returns 403 for citizen creating a campaign", async () => {
      const { status } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({
          title: "Citizen Campaign",
          description: "Should fail",
          category: "welfare",
          district: "Kathmandu",
        }),
      });

      expect(status).toBe(403);
    });

    it("returns 403 for volunteer creating a campaign", async () => {
      const { status } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(volunteer.token),
        body: JSON.stringify({
          title: "Volunteer Campaign",
          description: "Should fail",
          category: "welfare",
          district: "Kathmandu",
        }),
      });

      expect(status).toBe(403);
    });

    it("returns 401 without token", async () => {
      const { status } = await api("/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "No Auth Campaign",
          description: "Should fail",
          category: "welfare",
          district: "Kathmandu",
        }),
      });

      expect(status).toBe(401);
    });

    it("returns 400 for missing title", async () => {
      const { status } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          description: "Missing title",
          category: "welfare",
          district: "Kathmandu",
        }),
      });

      expect(status).toBe(400);
    });

    it("returns 400 for missing description", async () => {
      const { status } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          title: "Missing desc",
          category: "welfare",
          district: "Kathmandu",
        }),
      });

      expect(status).toBe(400);
    });

    it("returns 400 for missing category", async () => {
      const { status } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          title: "Missing category",
          description: "Has description",
          district: "Kathmandu",
        }),
      });

      expect(status).toBe(400);
    });

    it("returns 400 for missing district", async () => {
      const { status } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          title: "Missing district",
          description: "Has description",
          category: "welfare",
        }),
      });

      expect(status).toBe(400);
    });
  });

  describe("PUT /api/campaigns/:id", () => {
    let updateCampaignId: string;

    beforeAll(async () => {
      const s = uniqueSuffix();
      const { body } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          title: `Update Campaign ${s}`,
          description: "Will be updated",
          category: "health",
          district: "Bhaktapur",
        }),
      });
      updateCampaignId = body.id;
    });

    it("returns 200 for admin updating a campaign", async () => {
      const { status, body } = await api(`/campaigns/${updateCampaignId}`, {
        method: "PUT",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({ title: "Updated Campaign Title" }),
      });

      expect(status).toBe(200);
      expect(body.title).toBe("Updated Campaign Title");
    });

    it("returns 200 when changing status to FINISHED", async () => {
      const { status, body } = await api(`/campaigns/${updateCampaignId}`, {
        method: "PUT",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({ status: "FINISHED" }),
      });

      expect(status).toBe(200);
      expect(body.status).toBe("FINISHED");
      expect(body.finishedAt).toBeDefined();
    });

    it("returns 403 for citizen updating a campaign", async () => {
      const { status } = await api(`/campaigns/${updateCampaignId}`, {
        method: "PUT",
        headers: jsonHeaders(citizen.token),
        body: JSON.stringify({ title: "Hacked Title" }),
      });

      expect(status).toBe(403);
    });

    it("returns 404 for nonexistent campaign", async () => {
      const { status } = await api("/campaigns/cmp-fake-99999", {
        method: "PUT",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({ title: "Nope" }),
      });

      expect(status).toBe(404);
    });

    it("returns 400 for invalid status value", async () => {
      const { status } = await api(`/campaigns/${updateCampaignId}`, {
        method: "PUT",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({ status: "invalid_status" }),
      });

      expect(status).toBe(400);
    });
  });

  describe("DELETE /api/campaigns/:id", () => {
    it("returns 200 for superadmin deleting a campaign", async () => {
      const s = uniqueSuffix();
      const { body: created } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          title: `Delete Campaign ${s}`,
          description: "Will be deleted",
          category: "welfare",
          district: "Kathmandu",
        }),
      });

      const { status, body } = await api(`/campaigns/${created.id}`, {
        method: "DELETE",
        headers: jsonHeaders(superadmin.token),
      });

      expect(status).toBe(200);
      expect(body.message).toBeDefined();
    });

    it("returns 403 for admin trying to delete", async () => {
      const s = uniqueSuffix();
      const { body: created } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          title: `Admin Del Fail ${s}`,
          description: "Admin cannot delete",
          category: "welfare",
          district: "Kathmandu",
        }),
      });

      const { status } = await api(`/campaigns/${created.id}`, {
        method: "DELETE",
        headers: jsonHeaders(admin.token),
      });

      expect(status).toBe(403);
    });

    it("returns 403 for citizen trying to delete", async () => {
      const s = uniqueSuffix();
      const { body: created } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          title: `Citizen Del Fail ${s}`,
          description: "Citizen cannot delete",
          category: "welfare",
          district: "Kathmandu",
        }),
      });

      const { status } = await api(`/campaigns/${created.id}`, {
        method: "DELETE",
        headers: jsonHeaders(citizen.token),
      });

      expect(status).toBe(403);
    });

    it("returns 403 for volunteer trying to delete", async () => {
      const s = uniqueSuffix();
      const { body: created } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          title: `Vol Del Fail ${s}`,
          description: "Volunteer cannot delete",
          category: "welfare",
          district: "Kathmandu",
        }),
      });

      const { status } = await api(`/campaigns/${created.id}`, {
        method: "DELETE",
        headers: jsonHeaders(volunteer.token),
      });

      expect(status).toBe(403);
    });

    it("returns 404 for nonexistent campaign", async () => {
      const { status } = await api("/campaigns/cmp-fake-99999", {
        method: "DELETE",
        headers: jsonHeaders(superadmin.token),
      });

      expect(status).toBe(404);
    });
  });

  describe("POST /api/campaigns/:id/join", () => {
    let joinCampaignId: string;

    beforeAll(async () => {
      const s = uniqueSuffix();
      const { body } = await api("/campaigns", {
        method: "POST",
        headers: jsonHeaders(admin.token),
        body: JSON.stringify({
          title: `Join Campaign ${s}`,
          description: "For join testing",
          category: "welfare",
          district: "Kathmandu",
          status: "published",
          maxVolunteers: 2,
        }),
      });
      joinCampaignId = body.id;
    });

    it("returns 200 for volunteer joining a published campaign", async () => {
      const { status, body } = await api(
        `/campaigns/${joinCampaignId}/join`,
        {
          method: "POST",
          headers: jsonHeaders(volunteer.token),
        },
      );

      expect(status).toBe(200);
      expect(body.message).toBeDefined();
    });

    it("returns 200 for citizen joining a published campaign", async () => {
      const { status, body } = await api(
        `/campaigns/${joinCampaignId}/join`,
        {
          method: "POST",
          headers: jsonHeaders(citizen.token),
        },
      );

      expect(status).toBe(200);
      expect(body.message).toBeDefined();
    });

    it("returns 403 for admin joining a campaign", async () => {
      const { status } = await api(
        `/campaigns/${joinCampaignId}/join`,
        {
          method: "POST",
          headers: jsonHeaders(admin.token),
        },
      );

      expect(status).toBe(403);
    });

    it("returns 409 when already joined", async () => {
      const { status } = await api(
        `/campaigns/${joinCampaignId}/join`,
        {
          method: "POST",
          headers: jsonHeaders(volunteer.token),
        },
      );

      expect(status).toBe(409);
    });
  });

  describe("GET /api/campaigns/:id/participants", () => {
    it("returns 200 for valid campaign", async () => {
      if (!createdCampaignId) return;

      const { status, body } = await api(
        `/campaigns/${createdCampaignId}/participants`,
        { headers: jsonHeaders(citizen.token) },
      );

      expect(status).toBe(200);
      expect(body.data).toBeDefined();
      expect(Array.isArray(body.data)).toBe(true);
    });

    it("returns 404 for nonexistent campaign", async () => {
      const { status } = await api(
        "/campaigns/cmp-fake-99999/participants",
        { headers: jsonHeaders(citizen.token) },
      );

      expect(status).toBe(404);
    });
  });

  describe("GET /api/campaigns/joined", () => {
    it("returns 200 with joined campaigns", async () => {
      const { status, body } = await api("/campaigns/joined", {
        headers: jsonHeaders(volunteer.token),
      });

      expect(status).toBe(200);
      expect(body.data).toBeDefined();
      expect(Array.isArray(body.data)).toBe(true);
    });
  });
});
