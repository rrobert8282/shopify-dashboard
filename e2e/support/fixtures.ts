import { test as base, expect, request, type APIRequestContext } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { APP_URL, DATABASE_URL, SHOPIFY_URL } from "./env";
import type { Failure, RecordedCall } from "./fake-shopify";
import type { StoreState } from "./shopify-store";

export { expect };

export const PASSWORD = "e2e-password";
const passwordHash = bcrypt.hashSync(PASSWORD, 4);

if (!["localhost", "127.0.0.1"].includes(new URL(DATABASE_URL).hostname)) {
  throw new Error("E2E tests only run against a local database");
}

const db = new PrismaClient({ datasourceUrl: DATABASE_URL });

async function control(action: string, body?: unknown) {
  const response = await fetch(`${SHOPIFY_URL}/__control/${action}`, {
    method: "POST",
    body: body ? JSON.stringify(body) : undefined,
  });
  return (await response.json()) as { state: StoreState; calls: RecordedCall[] };
}

/** Controls and inspects the fake Shopify store. */
const shopify = {
  fail: (operation: string, failure: Failure) => control("fail", { operation, failure }),
  recover: () => control("recover"),
  state: async () => (await control("inspect")).state,
  allCalls: async () => (await control("inspect")).calls,
  calls: async (operation: string) =>
    (await control("inspect")).calls.filter((call) => call.operation === operation),
};

export async function logIn(api: APIRequestContext, email: string) {
  const { csrfToken } = await (await api.get("/api/auth/csrf")).json();
  await api.post("/api/auth/callback/credentials", {
    form: { email, password: PASSWORD, csrfToken },
  });
}

function createUser(email: string) {
  return db.user.create({ data: { email, name: "E2E User", passwordHash } });
}

interface Fixtures {
  db: PrismaClient;
  shopify: typeof shopify;
  /** A fresh user, already logged in to `page` and `api`. */
  user: { id: string; email: string };
  /** Requests made as `user`. */
  api: APIRequestContext;
  /** Requests made without a session. */
  anonymous: APIRequestContext;
  cleanState: void;
}

interface WorkerFixtures {
  janitor: APIRequestContext;
}

export const test = base.extend<Fixtures, WorkerFixtures>({
  // Keeps a session whose only job is emptying the server's widget cache.
  janitor: [
    async ({}, use) => {
      const email = `janitor-${crypto.randomUUID()}@example.com`;
      await createUser(email);
      const api = await request.newContext({ baseURL: APP_URL });
      await logIn(api, email);
      await use(api);
      await api.dispose();
    },
    { scope: "worker" },
  ],

  cleanState: [
    async ({ janitor }, use) => {
      await control("reset");
      await db.rateLimitEvent.deleteMany();
      await db.demoActivityLog.deleteMany();
      expect((await janitor.post("/api/admin/reset-demo-data")).status()).toBe(200);
      await control("reset");
      await use();
    },
    { auto: true },
  ],

  db: async ({}, use) => use(db),
  shopify: async ({}, use) => use(shopify),

  user: async ({ context }, use) => {
    const { id, email } = await createUser(`user-${crypto.randomUUID()}@example.com`);
    await logIn(context.request, email);
    await use({ id, email });
  },

  api: async ({ context, user }, use) => {
    expect(user.id).toBeTruthy();
    await use(context.request);
  },

  anonymous: async ({}, use) => {
    const api = await request.newContext({ baseURL: APP_URL });
    await use(api);
    await api.dispose();
  },
});
