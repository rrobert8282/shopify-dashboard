import { NextRequest, NextResponse } from "next/server";
// Phase 5 TODO: import prisma, read/write UserWidget rows scoped to
// the signed-in user (via Auth.js session, wired up in phase 3).

export async function GET() {
  return NextResponse.json({ layout: [], todo: "wire up in phase 5" });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  return NextResponse.json({ saved: false, received: body, todo: "wire up in phase 5" });
}
