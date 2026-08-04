import { NextRequest, NextResponse } from "next/server";
import { getWidgetDefinition } from "@/lib/widgets/catalog";
import { normalizeWidgetConfig } from "@/lib/widgets/config";
import { shopifyGraphQL } from "@/lib/shopify/client";
import { mapShopifyErrorToResponse } from "@/lib/shopify/error-response";
import { MOCK_WIDGET_DATA } from "@/lib/widgets/mock-data";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  const { key } = await params;
  const widget = getWidgetDefinition(key);

  if (!widget) {
    return NextResponse.json(
      { error: "Unknown widget key" },
      { status: 404 }
    );
  }

  const requestedConfig = Object.fromEntries(
    req.nextUrl.searchParams.entries()
  );

  const config = normalizeWidgetConfig(key, requestedConfig);
  const query = widget.buildQuery?.(config) ?? widget.query;

  if (!query || !widget.transform) {
    const mock = MOCK_WIDGET_DATA[key];

    if (!mock) {
      return NextResponse.json(
        { error: "No data available" },
        { status: 404 }
      );
    }

    return NextResponse.json(mock);
  }

  try {
    const raw = await shopifyGraphQL(query);
    const data = widget.transform(raw, config);

    return NextResponse.json(data);
  } catch (error) {
    console.error(`Widget "${key}" fetch failed:`, error);

    const mapped = mapShopifyErrorToResponse(
      error,
      "Failed to load widget data"
    );

    return NextResponse.json(mapped.body, {
      status: mapped.status,
    });
  }
}