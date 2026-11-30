"use client";

import { MutedText } from "@/client/components/ui/text";
import { RemoveButton } from "@/client/components/widgets/RemoveButton";
import type { ReadCardProps } from "@/client/components/widgets/types";
import { WidgetLoadError } from "@/client/components/widgets/WidgetLoadError";
import { WidgetSettings } from "@/client/components/widgets/WidgetSettings";
import { useWidgetData } from "@/client/hooks/useWidgetData";

export function ListCard({ widgetKey, title, config, onConfigure, onRemove }: ReadCardProps) {
  const query = useWidgetData(widgetKey, config);

  return (
    <div className="group relative rounded-xl border border-neutral-200 p-4">
      <RemoveButton onRemove={onRemove} />
      <WidgetSettings widgetKey={widgetKey} config={config} onConfigure={onConfigure} />

      <p className="mb-3 text-sm font-medium text-neutral-900">{title}</p>
      <ListContent query={query} />
    </div>
  );
}

function ListContent({ query }: { query: ReturnType<typeof useWidgetData> }) {
  if (query.isLoading) return <MutedText>Loading…</MutedText>;
  if (query.isError) return <WidgetLoadError query={query} />;

  const rows = query.data?.type === "list" ? query.data.rows : [];
  if (rows.length === 0) return <MutedText>No data.</MutedText>;

  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map(({ label, value }, index) => (
          <tr key={label} className={index > 0 ? "border-t border-neutral-100" : ""}>
            <td className="py-1.5 text-neutral-500">{label}</td>
            <td className="py-1.5 text-right text-neutral-900">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
