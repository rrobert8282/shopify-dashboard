import type { WidgetConfig } from "@/shared/widgets/config";

export interface WidgetCardProps {
  widgetKey: string;
  title: string;
  onRemove: () => void;
}

export interface ReadCardProps extends WidgetCardProps {
  config: WidgetConfig;
  /** Saves new settings; rejects when they cannot be saved. */
  onConfigure: (config: WidgetConfig) => Promise<void>;
}
