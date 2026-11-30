import type { ComponentProps } from "react";

const VARIANTS = {
  primary: "bg-neutral-900 text-white",
  outline: "border border-neutral-300 text-neutral-700 hover:bg-neutral-50",
  ghost: "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-700",
  danger: "border border-red-200 text-red-600 hover:bg-red-50",
};

interface ButtonProps extends ComponentProps<"button"> {
  variant?: keyof typeof VARIANTS;
}

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`rounded-md px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${VARIANTS[variant]} ${className}`.trim()}
      {...props}
    />
  );
}
