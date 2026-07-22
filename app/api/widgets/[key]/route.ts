import { NextRequest, NextResponse } from "next/server";
import { getWidgetDefinition } from "@/lib/widgets/catalog";

// Phase 4 TODO: run widget.query against shopifyGraphQL(), apply
// widget.transform, return the shaped data. Phase 8: wrap in the
// server-side cache and add error handling for rate limits/auth.
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  const { key } = await params;
  const widget = getWidgetDefinition(key);

  if (!widget) {
    return NextResponse.json({ error: "Unknown widget key" }, { status: 404 });
  }

  return NextResponse.json({ key, data: null, todo: "wire up in phase 4" });
}
