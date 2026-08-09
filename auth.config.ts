import type { NextAuthConfig } from "next-auth";

export const authConfig: NextAuthConfig = {
  pages: { signIn: "/login" },
  providers: [], // Real providers live in lib/auth.ts
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = Boolean(auth?.user);
      const { pathname } = nextUrl;

      const isAuthApi = pathname.startsWith("/api/auth");
      const isHealthApi = pathname === "/api/health";
      const isAuthPage =
        pathname.startsWith("/login") ||
        pathname.startsWith("/signup");

      // These endpoints must remain publicly accessible.
      if (isAuthApi || isHealthApi) {
        return true;
      }

      if (isAuthPage) {
        if (isLoggedIn) {
          return Response.redirect(new URL("/", nextUrl));
        }

        return true;
      }

      return isLoggedIn;
    },
  },
};