"use client";

import { useState } from "react";
import { Button } from "@/client/components/ui/Button";
import { WIDGET_CATALOG } from "@/shared/widgets/catalog";

export interface WidgetPickerProps {
  selectedKeys: string[];
  onAddWidget: (widgetKey: string) => void;
}

export function WidgetPicker({ selectedKeys, onAddWidget }: WidgetPickerProps) {
  const [open, setOpen] = useState(false);
  const available = WIDGET_CATALOG.filter(({ key }) => !selectedKeys.includes(key));

  function add(widgetKey: string) {
    onAddWidget(widgetKey);
    setOpen(false);
  }

  return (
    <div className="relative">
      <Button variant="outline" onClick={() => setOpen(!open)}>
        + Add widget
      </Button>

      {open && (
        <div className="absolute right-0 z-10 mt-2 w-56 rounded-lg border border-neutral-200 bg-white p-1 shadow-lg">
          {available.length === 0 && <p className="px-3 py-2 text-xs text-neutral-400">All widgets added</p>}

          {available.map(({ key, title }) => (
            <button
              key={key}
              type="button"
              onClick={() => add(key)}
              className="block w-full rounded-md px-3 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-50"
            >
              {title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
