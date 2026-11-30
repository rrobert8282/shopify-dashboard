import { NextRequest, NextResponse } from "next/server";
import { mapShopifyErrorToResponse } from "@/server/http/shopify-error-response";
import { getOrSetWidgetCache } from "@/server/widgets/cache";
import { getWidgetLoader } from "@/server/widgets/loaders";
import { getWidgetDefinition } from "@/shared/widgets/catalog";
import { normalizeWidgetConfig } from "@/shared/widgets/config";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  const { key } = await params;

  if (!getWidgetDefinition(key)) {
    return NextResponse.json({ error: "Unknown widget key" }, { status: 404 });
  }

  const load = getWidgetLoader(key);

  if (!load) {
    return NextResponse.json({ error: "No data available" }, { status: 404 });
  }

  const config = normalizeWidgetConfig(key, Object.fromEntries(req.nextUrl.searchParams));

  try {
    return NextResponse.json(await getOrSetWidgetCache(key, config, () => load(config)));
  } catch (error) {
    console.error(`Widget "${key}" fetch failed:`, error);

    const mapped = mapShopifyErrorToResponse(error, "Failed to load widget data");
    return NextResponse.json(mapped.body, { status: mapped.status });
  }
}
