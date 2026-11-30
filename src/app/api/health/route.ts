import { NextResponse } from "next/server";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" };

function report(status: string, database: string, httpStatus: number) {
  return NextResponse.json(
    { status, service: "shopify-dashboard", database, timestamp: new Date().toISOString() },
    { status: httpStatus, headers: HEADERS }
  );
}

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return report("ok", "connected", 200);
  } catch (error) {
    console.error("Health check failed:", error);
    return report("error", "unavailable", 503);
  }
}
