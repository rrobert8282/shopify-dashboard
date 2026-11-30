export const APP_PORT = 3100;
export const SHOPIFY_PORT = 3101;
export const DATABASE_PORT = 54329;
export const DATABASE_NAME = "dashboard_e2e";

export const APP_URL = `http://localhost:${APP_PORT}`;
export const SHOPIFY_URL = `http://127.0.0.1:${SHOPIFY_PORT}`;
export const SHOPIFY_DOMAIN = "e2e-store.myshopify.com";
export const DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${DATABASE_PORT}/${DATABASE_NAME}`;

/** Complete app configuration, so a developer's .env never leaks into a run. */
export const APP_ENV = {
  DATABASE_URL,
  NEXTAUTH_SECRET: "e2e-secret",
  NEXTAUTH_URL: APP_URL,
  AUTH_SECRET: "e2e-secret",
  AUTH_URL: APP_URL,
  AUTH_TRUST_HOST: "true",
  SHOPIFY_STORE_DOMAIN: SHOPIFY_DOMAIN,
  NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN: SHOPIFY_DOMAIN,
  SHOPIFY_CLIENT_ID: "e2e-client",
  SHOPIFY_CLIENT_SECRET: "e2e-secret",
  SHOPIFY_API_VERSION: "2026-07",
  DISABLE_SIGNUP: "false",
  NEXT_PUBLIC_DISABLE_SIGNUP: "false",
  DEMO_USER_EMAIL: "",
  DEMO_USER_PASSWORD: "",
};
