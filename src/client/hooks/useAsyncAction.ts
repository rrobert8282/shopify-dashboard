"use client";

import { useRef, useState } from "react";

export type ActionStatus = "idle" | "working" | "done" | "error";

interface RunOptions {
  /** Whether to show "done" briefly after success. */
  showDone?: boolean;
}

const DONE_MS = 2000;

/** Tracks the progress and error of one user-triggered operation. */
export function useAsyncAction() {
  const [status, setStatus] = useState<ActionStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function reset() {
    clearTimeout(timer.current);
    setStatus("idle");
    setError(null);
  }

  function resetAfter(ms: number) {
    clearTimeout(timer.current);
    timer.current = setTimeout(reset, ms);
  }

  async function run(action: () => Promise<void>, { showDone = true }: RunOptions = {}) {
    clearTimeout(timer.current);
    setStatus("working");
    setError(null);

    try {
      await action();
      setStatus(showDone ? "done" : "idle");
      if (showDone) resetAfter(DONE_MS);
    } catch (cause) {
      setStatus("error");
      setError(cause instanceof Error ? cause.message : "Something went wrong");
    }
  }

  return { status, isWorking: status === "working", error, run, reset, resetAfter };
}
