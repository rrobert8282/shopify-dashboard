import { HttpError } from "@/server/http/http-error";
import { actionRoute, type RequestBody } from "@/server/http/routes";
import { getAction, runAction } from "@/server/widgets/actions";

interface Context {
  params: Promise<{ key: string }>;
}

async function parseAction(input: RequestBody, { params }: Context) {
  const action = getAction((await params).key);
  if (!action) throw new HttpError(404, "Unknown or not-yet-implemented action widget");

  const missing = action.fields.filter(({ name, required }) => required && !input[name]);
  if (missing.length > 0) {
    throw new HttpError(400, `Missing required field(s): ${missing.map(({ name }) => name).join(", ")}`);
  }
  return { action, input };
}

export const POST = actionRoute(parseAction, async ({ action, input }, userId) => ({
  success: true,
  gid: await runAction(action, input, userId),
}));
