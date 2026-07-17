import { test as setup, expect } from "@playwright/test";
import { login } from "./helpers";

setup("authenticate as citizen", async ({ page }) => {
  await login(page, "citizen@example.com", "password123");
  await page.waitForURL("/");
});

setup("authenticate as volunteer", async ({ page }) => {
  await login(page, "volunteer@example.com", "password123");
  await page.waitForURL("/");
});

setup("authenticate as ngo", async ({ page }) => {
  await login(page, "ngo@example.com", "password123");
  await page.waitForURL("/");
});

setup("authenticate as admin", async ({ page }) => {
  await login(page, "admin@example.com", "password123");
  await page.waitForURL("/");
});

setup("authenticate as superadmin", async ({ page }) => {
  await login(page, "superadmin@example.com", "password123");
  await page.waitForURL("/");
});
