import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { mapShopifyErrorToResponse } from "@/server/http/shopify-error-response";
import { invalidateWidgetCache } from "@/server/widgets/cache";
import { isShopifyApiError } from "@/server/shopify/errors";
import { getAction } from "@/server/widgets/actions";
import { checkRateLimit } from "@/server/rate-limit";
import { ActionValidationError } from "@/server/action-errors";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allowed = await checkRateLimit(session.user.id, "action");
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many actions — please wait a moment and try again." },
      { status: 429 }
    );
  }


  const { key } = await params;
  const action = getAction(key);
  if (!action) {
    return NextResponse.json(
      { error: "Unknown or not-yet-implemented action widget" },
      { status: 404 }
    );
  }

  const input = await req.json().catch(() => ({}));

  const missing = action.fields.filter((f) => f.required && !input[f.name]);
  if (missing.length > 0) {
    return NextResponse.json(
      { error: `Missing required field(s): ${missing.map((f) => f.name).join(", ")}` },
      { status: 400 }
    );
  }

  try {
    const gid = await action.run(input);

    if (key === "create_customer") {
      invalidateWidgetCache(["customers_count"]);
    }

    await prisma.demoActivityLog.create({
      data: { userId: session.user.id, action: action.logAction, shopifyGid: gid },
    });

    return NextResponse.json({ success: true, gid });
  } catch (error) {
    if (error instanceof ActionValidationError) {
      return NextResponse.json(
        {
          error: error.message,
          code: "ACTION_VALIDATION",
          retryable: false,
        },
        { status: 400 }
      );
    }

    console.error(`Action "${key}" failed:`, error);

    if (isShopifyApiError(error)) {
      const mapped = mapShopifyErrorToResponse(error);

      return NextResponse.json(mapped.body, {
        status: mapped.status,
      });
    }

    const message =
      error instanceof Error
        ? error.message
        : "Failed to complete action";

    return NextResponse.json(
      {
        error: message,
        code: "ACTION_FAILED",
        retryable: false,
      },
      { status: 502 }
    );
  }
}