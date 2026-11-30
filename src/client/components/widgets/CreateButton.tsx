import { Button } from "@/client/components/ui/Button";
import type { ActionStatus } from "@/client/hooks/useAsyncAction";

export function CreateButton({ status }: { status: ActionStatus }) {
  return (
    <Button type="submit" disabled={status === "working"}>
      {status === "working" ? "Creating…" : status === "done" ? "Created ✓" : "Create"}
    </Button>
  );
}
