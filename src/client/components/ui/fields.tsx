import type { ComponentProps } from "react";

const FIELD = "rounded-md border border-neutral-300 px-2 py-1.5 text-sm";

export function Input(props: ComponentProps<"input">) {
  return <input className={FIELD} {...props} />;
}

export function Select({ className = "", ...props }: ComponentProps<"select">) {
  return <select className={`${FIELD} ${className}`.trim()} {...props} />;
}
