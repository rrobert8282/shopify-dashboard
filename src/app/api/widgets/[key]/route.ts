import { HttpError } from "@/server/http/http-error";
import { loadFromShopify, route } from "@/server/http/routes";
import { getOrSetWidgetCache } from "@/server/widgets/cache";
import { getWidgetLoader } from "@/server/widgets/loaders";
import { getWidgetDefinition } from "@/shared/widgets/catalog";
import { normalizeWidgetConfig } from "@/shared/widgets/config";

// Widget data is the same for every user; proxy.ts requires a session.
export const GET = route<{ params: Promise<{ key: string }> }>(async ({ req, context }) => {
  const { key } = await context.params;
  if (!getWidgetDefinition(key)) throw new HttpError(404, "Unknown widget key");

  const load = getWidgetLoader(key);
  if (!load) throw new HttpError(404, "No data available");

  const config = normalizeWidgetConfig(key, Object.fromEntries(req.nextUrl.searchParams));

  return loadFromShopify("Failed to load widget data", () =>
    getOrSetWidgetCache(key, config, () => load(config))
  );
});
