import { NextRequest, NextResponse } from "next/server";
import { getWidgetDefinition } from "@/shared/widgets/catalog";
import { normalizeWidgetConfig } from "@/shared/widgets/config";
import { shopifyGraphQL } from "@/server/shopify/client";
import { getOrSetWidgetCache } from "@/server/widgets/cache";
import { mapShopifyErrorToResponse } from "@/server/http/shopify-error-response";
import { getWidgetServerLoader } from "@/server/widgets/loaders";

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
  const serverLoader = getWidgetServerLoader(key);
  const query = widget.buildQuery?.(config) ?? widget.query;
  const transform = widget.transform;

  if (!serverLoader && (!query || !transform)) {
    return NextResponse.json(
      { error: "No data available" },
      { status: 404 }
    );
  }

  try {
    const data = await getOrSetWidgetCache(
      key,
      config,
      async () => {
        if (serverLoader) {
          return serverLoader(config);
        }

        if (!query || !transform) {
          throw new Error("Widget data source is misconfigured");
        }

        const raw = await shopifyGraphQL(query);
        return transform(raw, config);
      }
    );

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