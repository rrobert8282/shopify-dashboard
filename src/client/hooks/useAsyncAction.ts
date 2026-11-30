"use client";

import { useRef, useState } from "react";

export type ActionStatus = "idle" | "working" | "done" | "error";

interface Options {
  /** How long "done" stays visible. */
  doneMs?: number;
  /** How long an error stays visible. By default, until the next run. */
  errorMs?: number;
}

interface RunOptions {
  /** Whether success is shown as "done" before returning to idle. */
  showDone?: boolean;
}

/** Tracks the progress and error of one user-triggered operation. */
export function useAsyncAction({ doneMs = 2000, errorMs }: Options = {}) {
  const [status, setStatus] = useState<ActionStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function reset() {
    clearTimeout(timer.current);
    setStatus("idle");
    setError(null);
  }

  async function run(action: () => Promise<void>, { showDone = true }: RunOptions = {}) {
    reset();
    setStatus("working");

    try {
      await action();
      setStatus(showDone ? "done" : "idle");
      if (showDone) timer.current = setTimeout(reset, doneMs);
    } catch (cause) {
      setStatus("error");
      setError(cause instanceof Error ? cause.message : "Something went wrong");
      if (errorMs) timer.current = setTimeout(reset, errorMs);
    }
  }

  return { status, isWorking: status === "working", error, run, reset };
}
