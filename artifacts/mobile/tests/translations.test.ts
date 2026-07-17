import { translations } from "../translations";

describe("translations", () => {
  it("has English translations", () => {
    expect(translations.en).toBeDefined();
    expect(translations.en.home).toBe("Home");
    expect(translations.en.loading).toBe("Loading...");
  });

  it("has all required keys in English", () => {
    const requiredKeys = [
      "home",
      "tasks",
      "profile",
      "notifications",
      "campaigns",
      "loading",
      "ok",
      "cancel",
      "save",
      "error",
      "success",
      "email",
      "password",
      "signIn",
      "signUp",
      "citizen",
      "volunteer",
    ];
    for (const key of requiredKeys) {
      expect(translations.en).toHaveProperty(key);
    }
  });
});
