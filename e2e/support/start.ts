import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import EmbeddedPostgres from "embedded-postgres";
import { APP_ENV, APP_PORT, DATABASE_NAME, DATABASE_PORT, SHOPIFY_URL } from "./env";
import { startFakeShopify } from "./fake-shopify";

const env = { ...process.env, ...APP_ENV, NODE_ENV: "production" as const };
const preload = pathToFileURL(join(__dirname, "redirect-shopify.mjs"));

function run(command: string) {
  const { status } = spawnSync(command, { shell: true, stdio: "inherit", env });
  if (status !== 0) throw new Error(`"${command}" failed`);
}

async function main() {
  const postgres = new EmbeddedPostgres({
    databaseDir: mkdtempSync(join(tmpdir(), "dashboard-e2e-")),
    port: DATABASE_PORT,
    user: "postgres",
    password: "postgres",
    persistent: false,
    onLog: () => {},
  });

  await postgres.initialise();
  await postgres.start();
  await postgres.createDatabase(DATABASE_NAME);
  await startFakeShopify();

  run("npx prisma migrate deploy");
  run("npx prisma db seed");
  run("npx next build");

  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(APP_PORT)], {
    stdio: "inherit",
    env: { ...env, FAKE_SHOPIFY_URL: SHOPIFY_URL, NODE_OPTIONS: `--import ${preload}` },
  });

  async function stop() {
    app.kill();
    await postgres.stop();
    process.exit();
  }

  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
