import { type Page, type APIResponse, expect } from "@playwright/test";

export async function login(
  page: Page,
  email: string,
  password: string
): Promise<void> {
  await page.goto("/");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /sign in|log in|submit/i }).click();
}

export async function expectApiSuccess(
  response: APIResponse
): Promise<void> {
  expect(response.ok()).toBeTruthy();
}

export async function expectApiError(
  response: APIResponse,
  status: number
): Promise<void> {
  expect(response.status()).toBe(status);
}
