"use client";

import type { ComponentType } from "react";
import { CreateCard } from "@/client/components/widgets/CreateCard";
import { CreateOrderCard } from "@/client/components/widgets/CreateOrderCard";
import { EditCollectionCard } from "@/client/components/widgets/EditCollectionCard";
import { EditProductCard } from "@/client/components/widgets/EditProductCard";
import { ListCard } from "@/client/components/widgets/ListCard";
import { MetricCard } from "@/client/components/widgets/MetricCard";
import type { ReadCardProps, WidgetCardProps } from "@/client/components/widgets/types";
import { getWidgetDefinition } from "@/shared/widgets/catalog";

/** Action widgets that need more than the generated create form. */
const CUSTOM_ACTION_CARDS: Record<string, ComponentType<WidgetCardProps>> = {
  create_order: CreateOrderCard,
  edit_product: EditProductCard,
  edit_collection: EditCollectionCard,
};

/** Renders the card for any widget in the catalog. */
export function WidgetCard({ widgetKey, config, onConfigure, onRemove }: Omit<ReadCardProps, "title">) {
  const widget = getWidgetDefinition(widgetKey);
  if (!widget) return null;

  const cardProps = { widgetKey, title: widget.title, onRemove };

  switch (widget.category) {
    case "metric":
      return <MetricCard {...cardProps} config={config} onConfigure={onConfigure} />;
    case "list":
      return <ListCard {...cardProps} config={config} onConfigure={onConfigure} />;
    case "action": {
      const ActionCard = CUSTOM_ACTION_CARDS[widgetKey] ?? CreateCard;
      return <ActionCard {...cardProps} />;
    }
  }
}
