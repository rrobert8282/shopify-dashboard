"use client";

import { useRouter } from "next/navigation";
import { signUp } from "@/client/api/endpoints";
import { AuthForm, type Account } from "@/client/components/auth/AuthForm";
import { useLogIn } from "@/client/hooks/useLogIn";

export function SignupForm() {
  const router = useRouter();
  const logIn = useLogIn();

  async function handleSubmit(account: Account) {
    await signUp(account);
    if (!(await logIn(account))) router.push("/login");
  }

  return <AuthForm withName submitLabel="Sign up" workingLabel="Creating account…" onSubmit={handleSubmit} />;
}
