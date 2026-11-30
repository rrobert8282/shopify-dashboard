"use client";

import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

interface Credentials {
  email: string;
  password: string;
}

/** Returns a function that opens the dashboard, or false if login fails. */
export function useLogIn() {
  const router = useRouter();

  return async ({ email, password }: Credentials): Promise<boolean> => {
    const result = await signIn("credentials", { email, password, redirect: false });
    if (result?.error) return false;

    router.push("/");
    router.refresh();
    return true;
  };
}
