import { NextRequest, NextResponse } from "next/server";
import { ActionValidationError } from "@/server/action-errors";
import { auth } from "@/server/auth";
import { HttpError } from "@/server/http/http-error";
import { mapShopifyErrorToResponse } from "@/server/http/shopify-error";
import { checkRateLimit } from "@/server/rate-limit";
import { isShopifyApiError } from "@/server/shopify/errors";

export interface RouteArgs<Context> {
  req: NextRequest;
  context: Context;
}

export interface UserRouteArgs<Context> extends RouteArgs<Context> {
  userId: string;
}

/** Sends a handler's result, or the HttpError it throws, as JSON. */
export function route<Context>(handler: (args: RouteArgs<Context>) => Promise<object>) {
  return async (req: NextRequest, context: Context) => {
    try {
      return NextResponse.json(await handler({ req, context }));
    } catch (error) {
      if (!(error instanceof HttpError)) throw error;
      return NextResponse.json(error.body, { status: error.status });
    }
  };
}

/** A route that requires a logged-in user. */
export function userRoute<Context>(handler: (args: UserRouteArgs<Context>) => Promise<object>) {
  return route<Context>(async (args) => {
    const session = await auth();
    if (!session?.user?.id) throw new HttpError(401, "Unauthorized");

    return handler({ ...args, userId: session.user.id });
  });
}

/**
 * A rate-limited mutation. Errors thrown while running are reported as
 * action failures; errors thrown while parsing are not.
 */
export function actionRoute<Context, Input>(
  parse: (body: RequestBody, context: Context) => Input | Promise<Input>,
  run: (input: Input, userId: string) => Promise<object>
) {
  return userRoute<Context>(async ({ req, context, userId }) => {
    await requireRateLimit(userId, "action");
    const input = await parse(await readBody(req), context);

    try {
      return await run(input, userId);
    } catch (error) {
      throw toActionError(error, `${req.method} ${req.nextUrl.pathname}`);
    }
  });
}

export async function requireRateLimit(userId: string, action: string) {
  if (!(await checkRateLimit(userId, action))) {
    throw new HttpError(429, "Too many actions — please wait a moment and try again.");
  }
}

// Request bodies are untrusted; every handler validates what it reads.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type RequestBody = any;

/** Reads a JSON body, treating a missing or malformed one as empty. */
export function readBody(req: NextRequest): Promise<RequestBody> {
  return req.json().catch(() => ({}));
}

function toActionError(error: unknown, endpoint: string): HttpError {
  if (error instanceof HttpError) return error;

  if (error instanceof ActionValidationError) {
    return actionError(400, error.message, "ACTION_VALIDATION");
  }

  console.error(`${endpoint} failed:`, error);

  if (isShopifyApiError(error)) {
    const { status, body } = mapShopifyErrorToResponse(error);
    return new HttpError(status, body);
  }

  const message = error instanceof Error ? error.message : "Failed to complete action";
  return actionError(502, message, "ACTION_FAILED");
}

function actionError(status: number, error: string, code: string): HttpError {
  return new HttpError(status, { error, code, retryable: false });
}

/** Loads Shopify data, reporting any failure with its mapped status. */
export async function loadFromShopify<T>(failureMessage: string, load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    console.error(`${failureMessage}:`, error);

    const { status, body } = mapShopifyErrorToResponse(error, failureMessage);
    throw new HttpError(status, body);
  }
}
