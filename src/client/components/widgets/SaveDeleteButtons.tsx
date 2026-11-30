import { Button } from "@/client/components/ui/Button";
import type { ActionStatus } from "@/client/hooks/useAsyncAction";

interface SaveDeleteButtonsProps {
  status: ActionStatus;
  saveLabel: string;
  canSave?: boolean;
  onSave: () => void;
  onDelete: () => void;
}

export function SaveDeleteButtons({ status, saveLabel, canSave = true, onSave, onDelete }: SaveDeleteButtonsProps) {
  const isWorking = status === "working";

  return (
    <div className="flex gap-2">
      <Button className="flex-1" onClick={onSave} disabled={isWorking || !canSave}>
        {isWorking ? "Saving…" : status === "done" ? "Saved ✓" : saveLabel}
      </Button>
      <Button variant="danger" onClick={onDelete} disabled={isWorking}>
        Delete
      </Button>
    </div>
  );
}
