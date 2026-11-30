"use client";

import { DashboardHeader } from "@/client/components/dashboard/DashboardHeader";
import { WidgetGrid } from "@/client/components/dashboard/WidgetGrid";
import { MutedText } from "@/client/components/ui/text";
import { useDashboard } from "@/client/hooks/useDashboard";

export function Dashboard() {
  const { widgetKeys, configs, addWidget, removeWidget, reorderWidgets, configureWidget } = useDashboard();

  if (widgetKeys === null) return <MutedText>Loading your dashboard…</MutedText>;

  return (
    <>
      <DashboardHeader selectedKeys={widgetKeys} onAddWidget={addWidget} />
      <WidgetGrid
        widgetKeys={widgetKeys}
        configs={configs}
        onConfigure={configureWidget}
        onRemove={removeWidget}
        onReorder={reorderWidgets}
      />
    </>
  );
}
