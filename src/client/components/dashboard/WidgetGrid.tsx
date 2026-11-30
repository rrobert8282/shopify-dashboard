"use client";

import { SECTIONS, keysInSection, reorderSection } from "@/client/components/dashboard/sections";
import { WidgetSection } from "@/client/components/dashboard/WidgetSection";
import { MutedText } from "@/client/components/ui/text";
import { WidgetCard } from "@/client/components/widgets/WidgetCard";
import { normalizeWidgetConfig, type WidgetConfig } from "@/shared/widgets/config";
import type { WidgetConfigMap } from "@/shared/widgets/layout";

interface WidgetGridProps {
  widgetKeys: string[];
  configs: WidgetConfigMap;
  onConfigure: (widgetKey: string, config: WidgetConfig) => Promise<void>;
  onRemove: (widgetKey: string) => void;
  onReorder: (widgetKeys: string[]) => void;
}

export function WidgetGrid({ widgetKeys, configs, onConfigure, onRemove, onReorder }: WidgetGridProps) {
  if (widgetKeys.length === 0) {
    return <MutedText>No widgets yet — use &quot;Add widget&quot; to build your dashboard.</MutedText>;
  }

  return SECTIONS.map(({ category, className, columns }) => {
    const sectionKeys = keysInSection(widgetKeys, category);
    if (sectionKeys.length === 0) return null;

    return (
      <WidgetSection
        key={category}
        widgetKeys={sectionKeys}
        className={className}
        columns={columns}
        onReorder={(reordered) => onReorder(reorderSection(widgetKeys, category, reordered))}
        renderCard={(key) => (
          <WidgetCard
            widgetKey={key}
            config={normalizeWidgetConfig(key, configs[key])}
            onConfigure={(config) => onConfigure(key, config)}
            onRemove={() => onRemove(key)}
          />
        )}
      />
    );
  });
}
