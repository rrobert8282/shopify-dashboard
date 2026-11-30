import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { HttpError } from "@/server/http/http-error";
import { mapShopifyErrorToResponse } from "@/server/http/shopify-error";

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
