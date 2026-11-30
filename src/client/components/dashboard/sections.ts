import { getWidgetDefinition, type WidgetCategory } from "@/shared/widgets/catalog";

/** Dashboard sections, from top to bottom. */
export const SECTIONS: { category: WidgetCategory; className: string; columns: boolean }[] = [
  { category: "metric", className: "mb-3 grid grid-cols-1 items-start gap-3 sm:grid-cols-3", columns: false },
  { category: "list", className: "mb-3 flex flex-col gap-3 lg:flex-row lg:items-start", columns: true },
  { category: "action", className: "flex flex-col gap-3 sm:flex-row sm:items-start", columns: true },
];

export function keysInSection(widgetKeys: string[], category: WidgetCategory): string[] {
  return widgetKeys.filter((key) => getWidgetDefinition(key)?.category === category);
}

/** Replaces one section's order, returning the layout in section order. */
export function reorderSection(widgetKeys: string[], category: WidgetCategory, reordered: string[]): string[] {
  return SECTIONS.flatMap((section) =>
    section.category === category ? reordered : keysInSection(widgetKeys, section.category)
  );
}

export function splitIntoColumns(widgetKeys: string[]): [string[], string[]] {
  return [widgetKeys.filter((_, index) => index % 2 === 0), widgetKeys.filter((_, index) => index % 2 === 1)];
}
