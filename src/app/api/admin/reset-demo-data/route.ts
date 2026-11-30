import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { resetDemoData } from "@/server/services/demo-reset";
import { clearWidgetCache } from "@/server/widgets/cache";
import { checkRateLimit } from "@/server/rate-limit";

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allowed = await checkRateLimit(session.user.id, "reset");
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many actions — please wait a moment and try again." },
      { status: 429 }
    );
  }

  const result = await resetDemoData();
  clearWidgetCache();
  return NextResponse.json(result);

}