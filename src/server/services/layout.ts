import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { normalizeWidgetConfig, type WidgetConfig } from "@/shared/widgets/config";
import type { SavedLayout } from "@/shared/widgets/layout";

const toJson = (config: WidgetConfig) => config as Prisma.InputJsonValue;

export async function getLayout(userId: string): Promise<SavedLayout> {
  const [rows, user] = await Promise.all([
    prisma.userWidget.findMany({ where: { userId }, orderBy: { position: "asc" } }),
    prisma.user.findUnique({ where: { id: userId }, select: { dashboardInitialized: true } }),
  ]);

  return {
    layout: rows.map(({ widgetKey }) => widgetKey),
    configs: Object.fromEntries(
      rows.map(({ widgetKey, config }) => [widgetKey, normalizeWidgetConfig(widgetKey, config)])
    ),
    initialized: user?.dashboardInitialized ?? false,
  };
}

/** Replaces the user's widgets and order, keeping existing widget settings. */
export async function saveLayout(userId: string, widgetKeys: string[]): Promise<void> {
  const uniqueKeys = [...new Set(widgetKeys)];

  await prisma.$transaction([
    prisma.userWidget.deleteMany({ where: { userId, widgetKey: { notIn: uniqueKeys } } }),
    ...uniqueKeys.map((widgetKey, position) =>
      prisma.userWidget.upsert({
        where: { userId_widgetKey: { userId, widgetKey } },
        update: { position },
        create: { userId, widgetKey, position, config: toJson(normalizeWidgetConfig(widgetKey, null)) },
      })
    ),
    prisma.user.update({ where: { id: userId }, data: { dashboardInitialized: true } }),
  ]);
}

/** Saves one widget's settings, or returns null when it is not in the layout. */
export async function saveWidgetConfig(
  userId: string,
  widgetKey: string,
  requested: unknown
): Promise<WidgetConfig | null> {
  const config = normalizeWidgetConfig(widgetKey, requested);

  const { count } = await prisma.userWidget.updateMany({
    where: { userId, widgetKey },
    data: { config: toJson(config) },
  });
  return count > 0 ? config : null;
}
