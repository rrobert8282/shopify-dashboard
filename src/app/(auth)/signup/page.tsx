import { AuthPage, AuthPrompt } from "@/client/components/auth/AuthPage";
import { SignupForm } from "@/client/components/auth/SignupForm";

export default function SignupPage() {
  if (process.env.NEXT_PUBLIC_DISABLE_SIGNUP === "true") {
    return (
      <AuthPage title="Sign up" titleClassName="mb-4">
        <p className="text-sm text-neutral-500">
          This is a demo deployment — sign up is disabled. Use the demo login on the{" "}
          <a href="/login" className="underline">
            login page
          </a>
          .
        </p>
      </AuthPage>
    );
  }

  return (
    <AuthPage title="Sign up">
      <SignupForm />
      <AuthPrompt question="Already have an account?" href="/login" action="Log in" />
    </AuthPage>
  );
}
