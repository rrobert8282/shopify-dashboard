// NOTE: productVariantsBulkUpdate is the current (2023-10+) way to set
// variant fields — Shopify retired the older direct productVariantUpdate
// approach. If this errors, check the message against the schema for
// the API version in .env.
export const UPDATE_VARIANT_PRICE_MUTATION = `
  mutation UpdateVariantPrice($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
    productVariantsBulkUpdate(productId: $productId, variants: $variants) {
      productVariants {
        id
        price
      }
      userErrors {
        field
        message
      }
    }
  }
`;