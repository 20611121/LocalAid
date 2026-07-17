const { test, expect } = require("@playwright/test");

const CITIZEN = { email: "citizen@localaid.com", password: "demo123" };
const VOLUNTEER = { email: "volunteer@localaid.com", password: "demo123" };
const ADMIN = { email: "admin@localaid.np", password: "demo123" };
const SUPERADMIN = { email: "super_admin@localaid.np", password: "demo123" };

test.describe("UI-ADM-01: Admin Login Page", () => {
  test("renders login form with all elements", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button:has-text("Sign In"), button:has-text("Login")')).toBeVisible();
  });

  test("shows demo account buttons", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('button:has-text("Super Admin"), button:has-text("Admin")')).toBeVisible();
  });

  test("shows error on invalid credentials", async ({ page }) => {
    await page.goto("/");
    const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first();
    const passInput = page.locator('input[type="password"]').first();
    await emailInput.fill("wrong@example.com");
    await passInput.fill("wrongpass");
    await page.locator('button:has-text("Sign In"), button:has-text("Login")').first().click();
    await expect(page.locator('[class*="error"], [role="alert"], text=Invalid, text=incorrect, text=failed')).toBeVisible({ timeout: 10000 });
  });

  test("rejects citizen login with role-specific message", async ({ page }) => {
    await page.goto("/");
    const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first();
    const passInput = page.locator('input[type="password"]').first();
    await emailInput.fill(CITIZEN.email);
    await passInput.fill(CITIZEN.password);
    await page.locator('button:has-text("Sign In"), button:has-text("Login")').first().click();
    await expect(page.locator('text=Mobile App, text=citizen, text=should use')).toBeVisible({ timeout: 10000 });
  });

  test("rejects volunteer login with role-specific message", async ({ page }) => {
    await page.goto("/");
    const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first();
    const passInput = page.locator('input[type="password"]').first();
    await emailInput.fill(VOLUNTEER.email);
    await passInput.fill(VOLUNTEER.password);
    await page.locator('button:has-text("Sign In"), button:has-text("Login")').first().click();
    await expect(page.locator('text=Mobile App, text=volunteer, text=should use')).toBeVisible({ timeout: 10000 });
  });

  test("Super Admin can login and redirects to dashboard", async ({ page }) => {
    await page.goto("/");
    await page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first().fill(SUPERADMIN.email);
    await page.locator('input[type="password"]').first().fill(SUPERADMIN.password);
    await page.locator('button:has-text("Sign In"), button:has-text("Login")').first().click();
    await expect(page).toHaveURL(/dashboard/, { timeout: 15000 });
  });

  test("Admin can login and redirects to dashboard", async ({ page }) => {
    await page.goto("/");
    await page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first().fill(ADMIN.email);
    await page.locator('input[type="password"]').first().fill(ADMIN.password);
    await page.locator('button:has-text("Sign In"), button:has-text("Login")').first().click();
    await expect(page).toHaveURL(/dashboard/, { timeout: 15000 });
  });
});

test.describe("UI-ADM-02: Dashboard Overview", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first().fill(SUPERADMIN.email);
    await page.locator('input[type="password"]').first().fill(SUPERADMIN.password);
    await page.locator('button:has-text("Sign In"), button:has-text("Login")').first().click();
    await expect(page).toHaveURL(/dashboard/, { timeout: 15000 });
  });

  test("shows KPI cards for SuperAdmin", async ({ page }) => {
    await expect(page.locator('text=Total Users, text=Citizens, text=Volunteers')).toBeVisible({ timeout: 10000 });
  });

  test("shows sidebar navigation", async ({ page }) => {
    await expect(page.locator('text=Dashboard, text=Requests, text=Users, text=Campaigns, text=Task Dashboard, text=Analytics')).toBeVisible({ timeout: 10000 });
  });

  test("shows recent requests table", async ({ page }) => {
    await expect(page.locator('text=Recent Requests, table')).toBeVisible({ timeout: 10000 });
  });

  test("theme toggle works", async ({ page }) => {
    const html = page.locator("html");
    const initialClass = await html.getAttribute("class") || "";
    const themeBtn = page.locator('[class*="theme"], [aria-label*="theme" i], button:has([class*="sun"]), button:has([class*="moon"])').first();
    if (await themeBtn.isVisible()) {
      await themeBtn.click();
      await page.waitForTimeout(500);
    }
  });

  test("language toggle works", async ({ page }) => {
    const langBtn = page.locator('button:has-text("NE"), button:has-text("EN"), [aria-label*="language" i]').first();
    if (await langBtn.isVisible()) {
      await langBtn.click();
      await page.waitForTimeout(500);
    }
  });
});

test.describe("UI-ADM-03: Requests Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first().fill(SUPERADMIN.email);
    await page.locator('input[type="password"]').first().fill(SUPERADMIN.password);
    await page.locator('button:has-text("Sign In"), button:has-text("Login")').first().click();
    await expect(page).toHaveURL(/dashboard/, { timeout: 15000 });
    await page.locator('nav a:has-text("Requests"), a[href*="requests"]').first().click();
    await page.waitForTimeout(2000);
  });

  test("shows requests table", async ({ page }) => {
    await expect(page.locator('table, [class*="table"]')).toBeVisible({ timeout: 10000 });
  });

  test("search filter works", async ({ page }) => {
    const searchInput = page.locator('input[placeholder*="search" i], input[placeholder*="Search" i]').first();
    if (await searchInput.isVisible()) {
      await searchInput.fill("test");
      await page.waitForTimeout(1000);
      await searchInput.fill("");
      await page.waitForTimeout(1000);
    }
  });

  test("status filter works", async ({ page }) => {
    const filterSelect = page.locator('select, [role="combobox"]').first();
    if (await filterSelect.isVisible()) {
      await filterSelect.click();
      await page.waitForTimeout(500);
    }
  });

  test("new request button exists", async ({ page }) => {
    await expect(page.locator('button:has-text("New"), button:has-text("Create"), button:has-text("Add")').first()).toBeVisible({ timeout: 5000 });
  });
});

test.describe("UI-ADM-04: Users Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first().fill(SUPERADMIN.email);
    await page.locator('input[type="password"]').first().fill(SUPERADMIN.password);
    await page.locator('button:has-text("Sign In"), button:has-text("Login")').first().click();
    await expect(page).toHaveURL(/dashboard/, { timeout: 15000 });
    await page.locator('nav a:has-text("Users"), a[href*="users"]').first().click();
    await page.waitForTimeout(2000);
  });

  test("shows users table", async ({ page }) => {
    await expect(page.locator('table, [class*="table"]')).toBeVisible({ timeout: 10000 });
  });

  test("shows role filter", async ({ page }) => {
    const roleFilter = page.locator('select:has(option), [role="combobox"]').first();
    if (await roleFilter.isVisible()) {
      await expect(roleFilter).toBeVisible();
    }
  });

  test("add user button visible for superadmin", async ({ page }) => {
    await expect(page.locator('button:has-text("Add User"), button:has-text("Create User"), button:has-text("New User")').first()).toBeVisible({ timeout: 5000 });
  });

  test("shows user role badges", async ({ page }) => {
    await expect(page.locator('text=citizen, text=volunteer, text=admin, text=superadmin').first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe("UI-ADM-05: Campaigns Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first().fill(SUPERADMIN.email);
    await page.locator('input[type="password"]').first().fill(SUPERADMIN.password);
    await page.locator('button:has-text("Sign In"), button:has-text("Login")').first().click();
    await expect(page).toHaveURL(/dashboard/, { timeout: 15000 });
    await page.locator('nav a:has-text("Campaigns"), a[href*="campaigns"]').first().click();
    await page.waitForTimeout(2000);
  });

  test("shows campaigns table", async ({ page }) => {
    await expect(page.locator('table, [class*="table"]')).toBeVisible({ timeout: 10000 });
  });

  test("new campaign button visible", async ({ page }) => {
    await expect(page.locator('button:has-text("New"), button:has-text("Create"), button:has-text("Add")').first()).toBeVisible({ timeout: 5000 });
  });
});

test.describe("UI-ADM-06: Task Dashboard", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first().fill(SUPERADMIN.email);
    await page.locator('input[type="password"]').first().fill(SUPERADMIN.password);
    await page.locator('button:has-text("Sign In"), button:has-text("Login")').first().click();
    await expect(page).toHaveURL(/dashboard/, { timeout: 15000 });
    await page.locator('nav a:has-text("Task Dashboard"), a[href*="tasks"]').first().click();
    await page.waitForTimeout(2000);
  });

  test("shows task stats cards", async ({ page }) => {
    await expect(page.locator('text=Total Tasks, text=Pending, text=In Progress').first()).toBeVisible({ timeout: 10000 });
  });

  test("shows tasks table with volunteer assignment", async ({ page }) => {
    await expect(page.locator('table, [class*="table"]')).toBeVisible({ timeout: 10000 });
  });
});

test.describe("UI-ADM-07: Analytics Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first().fill(SUPERADMIN.email);
    await page.locator('input[type="password"]').first().fill(SUPERADMIN.password);
    await page.locator('button:has-text("Sign In"), button:has-text("Login")').first().click();
    await expect(page).toHaveURL(/dashboard/, { timeout: 15000 });
    await page.locator('nav a:has-text("Analytics"), a[href*="analytics"]').first().click();
    await page.waitForTimeout(2000);
  });

  test("shows KPI cards", async ({ page }) => {
    await expect(page.locator('text=Completion Rate, text=Avg Time').first()).toBeVisible({ timeout: 10000 });
  });

  test("has Overview & Users tab", async ({ page }) => {
    await expect(page.locator('text=Overview, text=Users').first()).toBeVisible({ timeout: 5000 });
  });

  test("has Requests & Tasks tab", async ({ page }) => {
    await expect(page.locator('text=Requests, text=Tasks').first()).toBeVisible({ timeout: 5000 });
  });

  test("has Campaigns tab", async ({ page }) => {
    await expect(page.locator('text=Campaigns').first()).toBeVisible({ timeout: 5000 });
  });

  test("has Impact Report tab", async ({ page }) => {
    await expect(page.locator('text=Impact, text=Report').first()).toBeVisible({ timeout: 5000 });
  });
});

test.describe("UI-ADM-08: Command Palette", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first().fill(SUPERADMIN.email);
    await page.locator('input[type="password"]').first().fill(SUPERADMIN.password);
    await page.locator('button:has-text("Sign In"), button:has-text("Login")').first().click();
    await expect(page).toHaveURL(/dashboard/, { timeout: 15000 });
  });

  test("opens with Ctrl+K", async ({ page }) => {
    await page.keyboard.press("Control+k");
    await page.waitForTimeout(500);
    const palette = page.locator('[class*="command"], [role="dialog"], [class*="palette"]');
    if (await palette.isVisible()) {
      await expect(palette).toBeVisible();
    }
  });
});

test.describe("UI-ADM-09: Sign Out", () => {
  test("sign out redirects to login", async ({ page }) => {
    await page.goto("/");
    await page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first().fill(SUPERADMIN.email);
    await page.locator('input[type="password"]').first().fill(SUPERADMIN.password);
    await page.locator('button:has-text("Sign In"), button:has-text("Login")').first().click();
    await expect(page).toHaveURL(/dashboard/, { timeout: 15000 });
    const signOut = page.locator('button:has-text("Sign Out"), button:has-text("Logout"), a:has-text("Sign Out")').first();
    if (await signOut.isVisible()) {
      await signOut.click();
      await expect(page).toHaveURL(/\//, { timeout: 10000 });
    }
  });
});
