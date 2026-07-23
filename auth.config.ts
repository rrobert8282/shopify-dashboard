import type { NextAuthConfig } from "next-auth";

export const authConfig: NextAuthConfig = {
  pages: { signIn: "/login" },
  providers: [], // real providers (Credentials + Prisma) live in lib/auth.ts
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const { pathname } = nextUrl;
      const isAuthApi = pathname.startsWith("/api/auth");
      const isAuthPage = pathname.startsWith("/login") || pathname.startsWith("/signup");

      // Never block NextAuth's own endpoints (session, csrf, callback,
      // signout) — the client fetches these to check login state, and
      // redirecting them breaks it (returns HTML where JSON is expected).
      if (isAuthApi) return true;

      if (isAuthPage) {
        if (isLoggedIn) return Response.redirect(new URL("/", nextUrl));
        return true;
      }
      return isLoggedIn;
    },
  },
};