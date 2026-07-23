import { NextRequest, NextResponse } from "next/server";
import { getWidgetDefinition } from "@/lib/widgets/catalog";
import { shopifyGraphQL } from "@/lib/shopify/client";
import { MOCK_WIDGET_DATA } from "@/lib/widgets/mock-data";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  const { key } = await params;
  const widget = getWidgetDefinition(key);

  if (!widget) {
    return NextResponse.json({ error: "Unknown widget key" }, { status: 404 });
  }

  // Not wired to Shopify yet — serve mock data. Remove this branch
  // (and eventually mock-data.ts) once every widget has a query.
  if (!widget.query || !widget.transform) {
    const mock = MOCK_WIDGET_DATA[key];
    if (!mock) {
      return NextResponse.json({ error: "No data available" }, { status: 404 });
    }
    return NextResponse.json(mock);
  }

  try {
    const raw = await shopifyGraphQL(widget.query);
    const data = widget.transform(raw);
    return NextResponse.json(data);
  } catch (err) {
    console.error(`Widget "${key}" fetch failed:`, err);
    return NextResponse.json(
      { error: "Failed to load widget data" },
      { status: 502 }
    );
  }
}