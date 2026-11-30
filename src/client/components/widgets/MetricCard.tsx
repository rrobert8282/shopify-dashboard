"use client";

import { RemoveButton } from "@/client/components/widgets/RemoveButton";
import type { ReadCardProps } from "@/client/components/widgets/types";
import { WidgetLoadError } from "@/client/components/widgets/WidgetLoadError";
import { WidgetSettings } from "@/client/components/widgets/WidgetSettings";
import { useWidgetData } from "@/client/hooks/useWidgetData";

export function MetricCard({ widgetKey, title, config, onConfigure, onRemove }: ReadCardProps) {
  const query = useWidgetData(widgetKey, config);
  const { data, isLoading, isError } = query;

  const hasValue = !isError && data?.type === "metric";
  const value = hasValue ? data.value : isLoading ? "…" : "—";

  return (
    <div className="group relative rounded-lg bg-neutral-50 p-4">
      <RemoveButton onRemove={onRemove} />
      <WidgetSettings widgetKey={widgetKey} config={config} onConfigure={onConfigure} />

      <p className="mb-1 text-xs text-neutral-500">{config.days ? `${title} (${config.days}d)` : title}</p>
      <p className="text-2xl font-medium text-neutral-900">{value}</p>

      <WidgetLoadError query={query} />
    </div>
  );
}
