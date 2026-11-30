import type { Page } from "@playwright/test";
import { expect } from "./fixtures";

/** Saves a layout for the logged-in user and opens the dashboard. */
export async function openDashboard(page: Page, widgetKeys: string[]) {
  const response = await page.request.post("/api/layout", { data: { widgetKeys } });
  expect(response.ok()).toBe(true);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "+ Add widget" })).toBeVisible();
}

export function card(page: Page, title: string) {
  return page.locator(".group").filter({ has: page.getByText(title, { exact: true }) });
}

export async function cardTitles(page: Page) {
  return page.locator(".group > p:first-of-type").allTextContents();
}

export async function savedLayout(page: Page) {
  return (await (await page.request.get("/api/layout")).json()) as {
    layout: string[];
    configs: Record<string, object>;
  };
}

/** Answers the next confirm dialog and returns its message. */
export function answerDialog(page: Page, accept: boolean) {
  return new Promise<string>((resolve) => {
    page.once("dialog", async (dialog) => {
      const message = dialog.message();
      await (accept ? dialog.accept() : dialog.dismiss());
      resolve(message);
    });
  });
}
