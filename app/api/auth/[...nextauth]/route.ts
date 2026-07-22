import { NextResponse } from "next/server";

// Phase 3 TODO: replace this stub with the real Auth.js handler:
//   import NextAuth from "next-auth";
//   import { PrismaAdapter } from "@auth/prisma-adapter";
//   import { prisma } from "@/lib/prisma";
//   export const { handlers } = NextAuth({ adapter: PrismaAdapter(prisma), providers: [...] });
//   export const { GET, POST } = handlers;

export async function GET() {
  return NextResponse.json({ todo: "wire up Auth.js in phase 3" }, { status: 501 });
}

export async function POST() {
  return NextResponse.json({ todo: "wire up Auth.js in phase 3" }, { status: 501 });
}
