"use client";

import { Button } from "@/client/components/ui/Button";
import { useTheme } from "@/client/hooks/useTheme";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${next} theme`;

  return (
    <Button variant="outline" onClick={toggleTheme} aria-label={label} title={label}>
      {next === "light" ? "Light mode" : "Dark mode"}
    </Button>
  );
}
