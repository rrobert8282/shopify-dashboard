import { HttpError } from "@/server/http/http-error";
import { readBody, userRoute } from "@/server/http/routes";
import { getLayout, saveLayout, saveWidgetConfig } from "@/server/services/layout";
import { getWidgetDefinition } from "@/shared/widgets/catalog";
import { isConfigurableWidgetKey } from "@/shared/widgets/config";

const isWidgetKey = (key: unknown) => typeof key === "string" && getWidgetDefinition(key) !== undefined;

export const GET = userRoute(({ userId }) => getLayout(userId));

export const POST = userRoute(async ({ req, userId }) => {
  const { widgetKeys } = await readBody(req);

  if (!Array.isArray(widgetKeys)) {
    throw new HttpError(400, "widgetKeys must be an array");
  }
  if (!widgetKeys.every(isWidgetKey)) {
    throw new HttpError(400, "Layout contains an unknown widget key");
  }

  await saveLayout(userId, widgetKeys);
  return { saved: true };
});

export const PATCH = userRoute(async ({ req, userId }) => {
  const { widgetKey, config } = await readBody(req);

  if (typeof widgetKey !== "string" || !isConfigurableWidgetKey(widgetKey)) {
    throw new HttpError(400, "Widget does not support configuration");
  }

  const savedConfig = await saveWidgetConfig(userId, widgetKey, config);
  if (!savedConfig) throw new HttpError(404, "Widget is not in this dashboard");

  return { saved: true, config: savedConfig };
});
