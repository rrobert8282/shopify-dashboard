import type { ReactNode } from "react";

interface TextProps {
  children: ReactNode;
}

export function MutedText({ children }: TextProps) {
  return <p className="text-sm text-neutral-400">{children}</p>;
}

/** Replaces content that could not be loaded. */
export function LoadErrorText({ children }: TextProps) {
  return <p className="text-sm text-red-500">{children}</p>;
}

/** Shown below a control. Renders nothing without a message. */
export function ErrorText({ children }: TextProps) {
  return children ? <p className="text-xs text-red-500">{children}</p> : null;
}
