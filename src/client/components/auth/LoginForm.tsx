"use client";

import { AuthForm, type Account } from "@/client/components/auth/AuthForm";
import { useLogIn } from "@/client/hooks/useLogIn";

export function LoginForm() {
  const logIn = useLogIn();

  async function handleSubmit(account: Account) {
    if (!(await logIn(account))) throw new Error("Invalid email or password");
  }

  return <AuthForm submitLabel="Log in" workingLabel="Logging in…" onSubmit={handleSubmit} />;
}
