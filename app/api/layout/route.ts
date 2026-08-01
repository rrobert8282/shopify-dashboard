import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
    layout: rows.map((r) => r.widgetKey),
    initialized: user?.dashboardInitialized ?? false,
  });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { widgetKeys } = await req.json().catch(() => ({ widgetKeys: null }));
  if (!Array.isArray(widgetKeys)) {
    return NextResponse.json(
      { error: "widgetKeys must be an array" },
      { status: 400 }
    );
  }

  const userId = session.user.id;

  // Dedupe defensively — a double-click or a race between near-
  // simultaneous saves could otherwise send the same key twice,
  // which would violate the (userId, widgetKey) unique constraint.
  const uniqueKeys = Array.from(new Set(widgetKeys as string[]));

  await prisma.$transaction([
    prisma.userWidget.deleteMany({ where: { userId } }),
    prisma.userWidget.createMany({
      data: uniqueKeys.map((widgetKey, index) => ({
        userId,
        widgetKey,
        position: index,
      })),
    }),
    prisma.user.update({
      where: { id: userId },
      data: { dashboardInitialized: true },
    }),
  ]);

  return NextResponse.json({ saved: true });
}