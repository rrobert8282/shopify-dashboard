import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { resetDemoData } from "@/lib/shopify/cleanup";
import { clearWidgetCache } from "@/lib/widgets/server-cache";

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await resetDemoData();
  clearWidgetCache();
  return NextResponse.json(result);

}