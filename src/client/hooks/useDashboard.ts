"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getLayout, saveWidgetConfig } from "@/client/api/endpoints";
import { pendingLayoutSaves, queueLayoutSave } from "@/client/api/layout-queue";
import { queryKeys } from "@/client/api/query-keys";
import { normalizeWidgetConfig, type WidgetConfig } from "@/shared/widgets/config";
import type { WidgetConfigMap } from "@/shared/widgets/layout";

const DEFAULT_WIDGET_KEYS = ["revenue_30d", "orders_count", "customers_count", "top_products", "recent_orders"];

/** The user's widgets and settings. `widgetKeys` is null while loading. */
export function useDashboard() {
  const { data: saved } = useQuery({ queryKey: queryKeys.layout, queryFn: getLayout });
  const [widgetKeys, setWidgetKeys] = useState<string[] | null>(null);
  const [configs, setConfigs] = useState<WidgetConfigMap>({});

  useEffect(() => {
    if (widgetKeys !== null || !saved) return;

    /* eslint-disable react-hooks/set-state-in-effect */
    if (saved.initialized) {
      setWidgetKeys(saved.layout);
      setConfigs(saved.configs);
    } else {
      setWidgetKeys(DEFAULT_WIDGET_KEYS);
      void queueLayoutSave(DEFAULT_WIDGET_KEYS);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [saved, widgetKeys]);

  function setLayout(next: string[]) {
    setWidgetKeys(next);
    void queueLayoutSave(next);
  }

  function setConfig(widgetKey: string, config: WidgetConfig) {
    setConfigs((current) => ({ ...current, [widgetKey]: config }));
  }

  function addWidget(widgetKey: string) {
    if (!widgetKeys || widgetKeys.includes(widgetKey)) return;

    setConfig(widgetKey, normalizeWidgetConfig(widgetKey, null));
    setLayout([...widgetKeys, widgetKey]);
  }

  function removeWidget(widgetKey: string) {
    if (!widgetKeys) return;

    setLayout(widgetKeys.filter((key) => key !== widgetKey));
  }

  /** Applies settings immediately and restores the old ones if saving fails. */
  async function configureWidget(widgetKey: string, config: WidgetConfig) {
    const previous = normalizeWidgetConfig(widgetKey, configs[widgetKey]);
    setConfig(widgetKey, config);

    try {
      await pendingLayoutSaves(); // A new widget must exist before it can be configured.
      setConfig(widgetKey, await saveWidgetConfig(widgetKey, config));
    } catch (error) {
      setConfig(widgetKey, previous);
      throw error;
    }
  }

  return { widgetKeys, configs, addWidget, removeWidget, reorderWidgets: setLayout, configureWidget };
}
