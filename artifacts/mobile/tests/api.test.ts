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
});
