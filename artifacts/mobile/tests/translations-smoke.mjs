// Standalone smoke test for translations (no native deps needed)
// Usage: npx tsx tests/translations-smoke.mjs

async function main() {
  console.log("\nTesting translations...\n");

  const { translations } = await import("../translations.js");

  let passed = 0;
  let failed = 0;

  function assert(condition, label) {
    if (condition) {
      console.log(`  PASS  ${label}`);
      passed++;
    } else {
      console.log(`  FAIL  ${label}`);
      failed++;
      process.exitCode = 1;
    }
  }

  assert(!!translations.en, "English translations exist");
  assert(translations.en.home === "Home", "English home key");
  assert(translations.en.loading === "Loading...", "English loading key");
  assert(translations.en.citizen === "Citizen", "English citizen key");
  assert(translations.en.volunteer === "Volunteer", "English volunteer key");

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
    assert(
      key in translations.en,
      `Required key "${key}" exists in English translations`,
    );
  }

  console.log(
    `\n${failed > 0 ? "SOME TESTS FAILED" : "ALL TESTS PASSED"} (${passed} passed, ${failed} failed)\n`,
  );
}

main().catch((e) => {
  console.error(`FATAL: ${e.message}`);
  process.exitCode = 1;
});
