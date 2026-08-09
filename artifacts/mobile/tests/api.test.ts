describe("API client helpers", () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...OLD_ENV };
    delete process.env.EXPO_PUBLIC_API_BASE_URL;
  });

  afterEach(() => {
    process.env = OLD_ENV;
  });

  it("uses EXPO_PUBLIC_API_BASE_URL when set", () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = "https://api.example.com/api";
    const { getApiBaseUrl } = require("../lib/api");
    expect(getApiBaseUrl()).toBe("https://api.example.com/api");
  });

  it("list getters unwrap paginated { data, meta } responses into arrays", async () => {
    const api = require("../lib/api");
    api.setAuthTokenSync("test-token");

    const originalFetch = global.fetch;
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        success: true,
        message: "OK",
        data: [{ id: "r1" }, { id: "r2" }],
        meta: { total: 2, page: 1, limit: 50, totalPages: 1 },
        timestamp: new Date().toISOString(),
      }),
    })) as unknown as typeof fetch;

    try {
      const [reqs, camps] = await Promise.all([
        api.getRequests(),
        api.getCampaigns(),
      ]);

      expect(Array.isArray(reqs)).toBe(true);
      expect(Array.isArray(camps)).toBe(true);
      expect(reqs).toHaveLength(2);
      expect(camps).toHaveLength(2);
      expect(reqs[0].id).toBe("r1");
    } finally {
      global.fetch = originalFetch;
    }
  });
});
