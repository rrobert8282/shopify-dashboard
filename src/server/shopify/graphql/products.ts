export const LIST_PRODUCTS_QUERY = `
  query ListProducts {
    products(first: 50) {
      edges {
        node {
          id
          title
          variants(first: 1) {
            edges {
              node {
                id
                price
                inventoryQuantity
                inventoryItem {
                  id
                }
              }
            }
          }
        }
      }
    }
  }
`;

// NOTE: Shopify's product mutation input type name has shifted across
// API versions in the past. If this fails, check the exact GraphQL
// error — it will name the correct input type for the API version in
// .env (SHOPIFY_API_VERSION).
export const CREATE_PRODUCT_MUTATION = `
  mutation CreateProduct($input: ProductInput!) {
    productCreate(input: $input) {
      product {
        id
        title
        variants(first: 1) {
          edges {
            node {
              id
              inventoryItem {
                id
              }
            }
          }
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export const UPDATE_PRODUCT_MUTATION = `
  mutation UpdateProduct($input: ProductInput!) {
    productUpdate(input: $input) {
      product {
        id
        title
      }
      userErrors {
        field
        message
      }
    }
  }
`;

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

export const DELETE_PRODUCT_MUTATION = `
  mutation DeleteProduct($input: ProductDeleteInput!) {
    productDelete(input: $input) {
      deletedProductId
      userErrors {
        field
        message
      }
    }
  }
`;
