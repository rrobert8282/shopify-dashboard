const SHOPIFY = ["shopify"] as const;
const WIDGET = ["widget"] as const;

export const queryKeys = {
  layout: ["layout"] as const,

  shopify: SHOPIFY,
  products: [...SHOPIFY, "products"] as const,
  customers: [...SHOPIFY, "customers"] as const,
  collections: [...SHOPIFY, "collections"] as const,
  collectionProducts: (collectionId: string) => [...SHOPIFY, "collections", collectionId, "products"] as const,

  widgets: WIDGET,
  widget: (widgetKey: string, ...config: object[]) => [...WIDGET, widgetKey, ...config] as const,
};
