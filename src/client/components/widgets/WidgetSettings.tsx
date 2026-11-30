"use client";

import { useState } from "react";
import type { ReadCardProps } from "@/client/components/widgets/types";
import { useAsyncAction } from "@/client/hooks/useAsyncAction";
import {
  isConfigurableWidgetKey,
  normalizeWidgetConfig,
  WIDGET_DAY_OPTIONS,
  WIDGET_LIMIT_OPTIONS,
} from "@/shared/widgets/config";

const DAYS = { name: "days", label: "Date range", unit: "days", options: WIDGET_DAY_OPTIONS } as const;
const LIMIT = { name: "limit", label: "Rows shown", unit: "rows", options: WIDGET_LIMIT_OPTIONS } as const;

type WidgetSettingsProps = Pick<ReadCardProps, "widgetKey" | "config" | "onConfigure">;

export function WidgetSettings({ widgetKey, config, onConfigure }: WidgetSettingsProps) {
  const [open, setOpen] = useState(false);
  const { isWorking, error, run } = useAsyncAction();

  if (!isConfigurableWidgetKey(widgetKey)) return null;

  const setting = widgetKey === "revenue_30d" ? DAYS : LIMIT;

  function save(value: string) {
    const next = normalizeWidgetConfig(widgetKey, { [setting.name]: value });
    void run(() => onConfigure(next), { showDone: false });
  }

  return (
    <div className="absolute right-8 top-2 z-20">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={`Configure ${widgetKey}`}
        className="flex h-5 w-5 items-center justify-center rounded-full text-xs text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700"
      >
        ⚙
      </button>

      {open && (
        <div className="absolute right-0 top-7 w-40 rounded-lg border border-neutral-200 bg-white p-3 shadow-lg">
          <label className="mb-1 block text-xs font-medium text-neutral-700">{setting.label}</label>

          <select
            value={config[setting.name]}
            disabled={isWorking}
            onChange={(event) => save(event.target.value)}
            className="w-full rounded-md border border-neutral-300 px-2 py-1.5 text-xs disabled:opacity-50"
          >
            {setting.options.map((option) => (
              <option key={option} value={option}>
                {`${option} ${setting.unit}`}
              </option>
            ))}
          </select>

          {isWorking && <p className="mt-1 text-xs text-neutral-400">Saving…</p>}
          {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
        </div>
      )}
    </div>
  );
}
