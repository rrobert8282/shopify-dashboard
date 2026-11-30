/** Shopify resources offered by the dashboard's dropdowns. */

export interface ProductOption {
  id: string;
  title: string;
  variantId: string;
  inventoryItemId: string;
  price: string;
  stock: number;
}

export interface CustomerOption {
  id: string;
  displayName: string;
  email: string | null;
}

export interface CollectionOption {
  id: string;
  title: string;
}

export interface CollectionProduct {
  id: string;
  title: string;
}
