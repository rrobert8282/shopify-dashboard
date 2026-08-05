import { normalizeWidgetConfig } from "@/lib/widgets/config";

export const DEFAULT_WIDGET_CACHE_TTL_MS = 60_000;

interface WidgetCacheEntry {
  widgetKey: string;
  expiresAt: number;
  value: Promise<unknown>;
}

const widgetCache = new Map<string, WidgetCacheEntry>();

export function buildWidgetCacheKey(
  widgetKey: string,
  requestedConfig: unknown
): string {
  const config = normalizeWidgetConfig(
    widgetKey,
    requestedConfig
  );

  return JSON.stringify([widgetKey, config]);
}

export async function getOrSetWidgetCache<T>(
  widgetKey: string,
  requestedConfig: unknown,
  loader: () => Promise<T>,
  ttlMs = DEFAULT_WIDGET_CACHE_TTL_MS
): Promise<T> {
  const cacheKey = buildWidgetCacheKey(
    widgetKey,
    requestedConfig
  );

  const now = Date.now();
  const existing = widgetCache.get(cacheKey);

  if (existing && existing.expiresAt > now) {
    return existing.value as Promise<T>;
  }

  if (existing) {
    widgetCache.delete(cacheKey);
  }

  const value = Promise.resolve().then(loader);

  widgetCache.set(cacheKey, {
    widgetKey,
    expiresAt: now + ttlMs,
    value,
  });

  try {
    return await value;
  } catch (error) {
    const current = widgetCache.get(cacheKey);

    if (current?.value === value) {
      widgetCache.delete(cacheKey);
    }

    throw error;
  }
}

export function invalidateWidgetCache(
  widgetKeys?: readonly string[]
) {
  if (!widgetKeys) {
    widgetCache.clear();
    return;
  }

  const requestedKeys = new Set(widgetKeys);

  for (const [cacheKey, entry] of widgetCache) {
    if (requestedKeys.has(entry.widgetKey)) {
      widgetCache.delete(cacheKey);
    }
  }
}

export function clearWidgetCache() {
  widgetCache.clear();
}