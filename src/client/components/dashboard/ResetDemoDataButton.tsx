"use client";

import { useQueryClient } from "@tanstack/react-query";
import { resetDemoData } from "@/client/api/endpoints";
import { queryKeys } from "@/client/api/query-keys";
import { Button } from "@/client/components/ui/Button";
import { useAsyncAction, type ActionStatus } from "@/client/hooks/useAsyncAction";

const CONFIRMATION =
  "This deletes every demo product/order created through this dashboard, for all users. Continue?";
const RESULT_MS = 5000;

const LABELS: Record<ActionStatus, string> = {
  idle: "Reset demo data",
  working: "Resetting…",
  done: "Reset ✓",
  error: "Failed",
};

export function ResetDemoDataButton() {
  const queryClient = useQueryClient();
  const { status, isWorking, error, run } = useAsyncAction({ doneMs: RESULT_MS, errorMs: RESULT_MS });

  async function reset() {
    await resetDemoData();
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.shopify }),
      queryClient.invalidateQueries({ queryKey: queryKeys.widgets }),
    ]);
  }

  return (
    <div className="relative">
      <Button variant="ghost" onClick={() => confirm(CONFIRMATION) && run(reset)} disabled={isWorking}>
        {LABELS[status]}
      </Button>

      {error && (
        <p className="absolute right-0 top-full z-20 mt-2 w-72 rounded-md border border-red-200 bg-white p-2 text-xs text-red-600 shadow-lg">
          {error}
        </p>
      )}
    </div>
  );
}
