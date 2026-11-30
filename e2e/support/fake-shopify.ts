import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { SHOPIFY_PORT } from "./env";
import { ShopifyStore } from "./shopify-store";

/** How a GraphQL operation should fail until the next reset. */
export type Failure = "throttled" | "unauthorized" | "server-error" | "network" | "graphql-error" | "user-error" | "empty";

export interface RecordedCall {
  operation: string;
  variables: Record<string, unknown>;
}

const store = new ShopifyStore();
const failures = new Map<string, Failure>();
let calls: RecordedCall[] = [];

async function readText(req: IncomingMessage) {
  let text = "";
  for await (const chunk of req) text += chunk;
  return text;
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function sendFailure(res: ServerResponse, failure: Failure, query: string) {
  const rootField = /\{\s*(\w+)/.exec(query)![1];

  switch (failure) {
    case "throttled":
      return send(res, 200, { errors: [{ message: "Throttled", extensions: { code: "THROTTLED" } }] });
    case "unauthorized":
      return send(res, 401, { errors: [{ message: "Invalid token" }] });
    case "server-error":
      return send(res, 500, {});
    case "network":
      return res.destroy();
    case "graphql-error":
      return send(res, 200, { errors: [{ message: "Bad query" }] });
    case "user-error":
      return send(res, 200, {
        data: { [rootField]: { userErrors: [{ field: [], message: "First problem" }, { field: [], message: "Second problem" }] } },
      });
    case "empty":
      return send(res, 200, { data: { [rootField]: { userErrors: [] } } });
  }
}

function handleGraphQL(res: ServerResponse, body: string) {
  const { query, variables = {} } = JSON.parse(body);
  const operation = /(?:query|mutation) (\w+)/.exec(query)![1];
  calls.push({ operation, variables });

  const failure = failures.get(operation);
  if (failure) return sendFailure(res, failure, query);

  send(res, 200, { data: store.execute(operation, query, variables) });
}

function handleControl(res: ServerResponse, path: string, body: string) {
  if (path === "/__control/reset") {
    store.reset();
    failures.clear();
    calls = [];
  } else if (path === "/__control/fail") {
    const { operation, failure } = JSON.parse(body);
    failures.set(operation, failure);
  } else if (path === "/__control/recover") {
    failures.clear();
  }
  send(res, 200, { state: store.state, calls });
}

export function startFakeShopify() {
  const server = createServer(async (req, res) => {
    try {
      const body = await readText(req);
      const path = req.url ?? "/";

      if (path.startsWith("/__control/")) return handleControl(res, path, body);
      if (path.endsWith("/access_token")) return send(res, 200, { access_token: "e2e-token", expires_in: 86_400 });
      handleGraphQL(res, body);
    } catch (error) {
      console.error("Fake Shopify error:", error);
      send(res, 500, {});
    }
  });

  return new Promise<typeof server>((resolve) => server.listen(SHOPIFY_PORT, "127.0.0.1", () => resolve(server)));
}
