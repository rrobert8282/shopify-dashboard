import type { WidgetConfig } from "@/shared/widgets/config";

export type WidgetConfigMap = Record<string, WidgetConfig>;

export interface SavedLayout {
  layout: string[];
  configs: WidgetConfigMap;
  initialized: boolean;
}
