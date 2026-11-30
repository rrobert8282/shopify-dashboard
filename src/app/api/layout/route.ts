import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { getWidgetDefinition } from "@/shared/widgets/catalog";
import {
  isConfigurableWidgetKey,
  normalizeWidgetConfig,
} from "@/shared/widgets/config";

export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  const [rows, user] = await Promise.all([
    prisma.userWidget.findMany({
      where: { userId },
      orderBy: { position: "asc" },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { dashboardInitialized: true },
    }),
  ]);

  return NextResponse.json({
    layout: rows.map((row) => row.widgetKey),
    configs: Object.fromEntries(
      rows.map((row) => [
        row.widgetKey,
        normalizeWidgetConfig(row.widgetKey, row.config),
      ])
    ),
    initialized: user?.dashboardInitialized ?? false,
  });
}

export async function POST(req: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { widgetKeys } = await req
    .json()
    .catch(() => ({ widgetKeys: null }));

  if (!Array.isArray(widgetKeys)) {
    return NextResponse.json(
      { error: "widgetKeys must be an array" },
      { status: 400 }
    );
  }

  const invalidKey = widgetKeys.find(
    (key) =>
      typeof key !== "string" || !getWidgetDefinition(key)
  );

  if (invalidKey !== undefined) {
    return NextResponse.json(
      { error: "Layout contains an unknown widget key" },
      { status: 400 }
    );
  }

  const userId = session.user.id;
  const uniqueKeys = Array.from(new Set(widgetKeys as string[]));

  const removeMissing =
    uniqueKeys.length === 0
      ? prisma.userWidget.deleteMany({ where: { userId } })
      : prisma.userWidget.deleteMany({
        where: {
          userId,
          widgetKey: { notIn: uniqueKeys },
        },
      });

  await prisma.$transaction([
    removeMissing,

    ...uniqueKeys.map((widgetKey, position) =>
      prisma.userWidget.upsert({
        where: {
          userId_widgetKey: {
            userId,
            widgetKey,
          },
        },
        update: {
          position,
        },
        create: {
          userId,
          widgetKey,
          position,
          config: normalizeWidgetConfig(
            widgetKey,
            null
          ) as Prisma.InputJsonValue,
        },
      })
    ),

    prisma.user.update({
      where: { id: userId },
      data: { dashboardInitialized: true },
    }),
  ]);

  return NextResponse.json({ saved: true });
}

export async function PATCH(req: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { widgetKey, config } = await req.json().catch(() => ({}));

  if (
    typeof widgetKey !== "string" ||
    !isConfigurableWidgetKey(widgetKey)
  ) {
    return NextResponse.json(
      { error: "Widget does not support configuration" },
      { status: 400 }
    );
  }

  const normalizedConfig = normalizeWidgetConfig(widgetKey, config);

  const result = await prisma.userWidget.updateMany({
    where: {
      userId: session.user.id,
      widgetKey,
    },
    data: {
      config: normalizedConfig as Prisma.InputJsonValue,
    },
  });

  if (result.count === 0) {
    return NextResponse.json(
      { error: "Widget is not in this dashboard" },
      { status: 404 }
    );
  }

  return NextResponse.json({
    saved: true,
    config: normalizedConfig,
  });
}