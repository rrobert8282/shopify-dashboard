import type { NextAuthConfig } from "next-auth";

/** The part of the Auth.js setup that proxy.ts can use: no database access. */
export const authConfig: NextAuthConfig = {
  pages: { signIn: "/login" },
  providers: [], // Added in ./index.ts
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const { pathname } = nextUrl;
      const isLoggedIn = Boolean(auth?.user);

      const isPublicApi = pathname.startsWith("/api/auth") || pathname === "/api/health";
      if (isPublicApi) return true;

      const isAuthPage = pathname.startsWith("/login") || pathname.startsWith("/signup");
      if (isAuthPage) return isLoggedIn ? Response.redirect(new URL("/", nextUrl)) : true;

      return isLoggedIn;
    },
  },
};
