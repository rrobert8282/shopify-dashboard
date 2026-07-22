import { NextRequest, NextResponse } from "next/server";
import { getWidgetDefinition } from "@/lib/widgets/catalog";

// Phase 6 TODO: run the corresponding Shopify mutation (productCreate,
// collectionCreate, draftOrderCreate), log to DemoActivityLog via
// Prisma, return the created resource.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  const { key } = await params;
  const widget = getWidgetDefinition(key);

  if (!widget || widget.category !== "action") {
    return NextResponse.json(
      { error: "Unknown or non-action widget key" },
      { status: 404 }
    );
  }

  const body = await req.json().catch(() => ({}));

  return NextResponse.json({
    key,
    received: body,
    todo: "wire up Shopify mutation in phase 6",
  });
}
