import type { ReactNode } from "react";

interface AuthPageProps {
  title: string;
  titleClassName?: string;
  children: ReactNode;
}

export function AuthPage({ title, titleClassName = "mb-6", children }: AuthPageProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center p-6">
      <h1 className={`${titleClassName} text-lg font-medium text-neutral-900`}>{title}</h1>
      {children}
    </main>
  );
}

interface AuthPromptProps {
  question: string;
  href: string;
  action: string;
}

/** Links to the other auth page. */
export function AuthPrompt({ question, href, action }: AuthPromptProps) {
  return (
    <p className="mt-4 text-xs text-neutral-500">
      {question}{" "}
      <a href={href} className="underline">
        {action}
      </a>
    </p>
  );
}
