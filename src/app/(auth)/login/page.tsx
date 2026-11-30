import { AuthPage, AuthPrompt } from "@/client/components/auth/AuthPage";
import { LoginForm } from "@/client/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <AuthPage title="Log in">
      <LoginForm />
      <AuthPrompt question="No account?" href="/signup" action="Sign up" />
    </AuthPage>
  );
}
