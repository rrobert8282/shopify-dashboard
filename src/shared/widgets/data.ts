export type WidgetData =
  | { type: "metric"; value: string }
  | { type: "list"; rows: { label: string; value: string }[] };
