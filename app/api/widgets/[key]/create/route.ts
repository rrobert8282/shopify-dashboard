import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { shopifyGraphQL } from "@/lib/shopify/client";
import { getActionDefinition } from "@/lib/widgets/actions";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { key } = await params;
  const action = getActionDefinition(key);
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
    let gid: string;

    if (action.execute) {
      gid = await action.execute(input);
    } else if (action.mutation && action.buildVariables && action.extractGid) {
      const raw = await shopifyGraphQL(action.mutation, action.buildVariables(input));
      gid = action.extractGid(raw);
    } else {
      return NextResponse.json(
        { error: "Action widget is misconfigured (no execute or mutation path)" },
        { status: 500 }
      );
    }

    await prisma.demoActivityLog.create({
      data: { userId: session.user.id, action: action.logAction, shopifyGid: gid },
    });

    return NextResponse.json({ success: true, gid });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to complete action";
    console.error(`Action "${key}" failed:`, err);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}