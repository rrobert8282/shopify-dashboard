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

  await prisma.$transaction([
    prisma.userWidget.deleteMany({ where: { userId } }),
    prisma.userWidget.createMany({
      data: widgetKeys.map((widgetKey: string, index: number) => ({
        userId,
        widgetKey,
        position: index,
      })),
    }),
    // Marks that this user has explicitly saved a layout at least
    // once — an empty save is a valid, intentional state, not "never
    // initialized."
    prisma.user.update({
      where: { id: userId },
      data: { dashboardInitialized: true },
    }),
  ]);

  return NextResponse.json({ saved: true });
}