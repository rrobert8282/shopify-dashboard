import type { ReactNode } from "react";
import { RemoveButton } from "@/client/components/widgets/RemoveButton";

interface ActionCardProps {
  title: string;
  onRemove: () => void;
  children: ReactNode;
}

/** The frame shared by every widget that writes to Shopify. */
export function ActionCard({ title, onRemove, children }: ActionCardProps) {
  return (
    <div className="group relative rounded-lg border border-neutral-200 border-l-4 border-l-indigo-400 p-4">
      <RemoveButton onRemove={onRemove} />
      <p className="mb-3 text-sm font-medium text-neutral-900">{title}</p>
      {children}
    </div>
  );
}
