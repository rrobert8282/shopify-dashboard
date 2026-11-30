/** In-memory Shopify store behind the fake GraphQL server. */

export interface Product {
  id: string;
  title: string;
  price: string;
  stock: number;
  published: boolean;
}

export interface Collection {
  id: string;
  title: string;
  productIds: string[];
  published: boolean;
}

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
}

interface Order {
  id: string;
  name: string;
  daysAgo: number;
  amount: string;
  lines: { productId: string; quantity: number }[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Variables = Record<string, any>;

const DAY_MS = 24 * 60 * 60 * 1000;
const ORDERS_PER_PAGE = 2;

const gid = (type: string, id: number | string) => `gid://shopify/${type}/${id}`;
const edges = <T>(nodes: T[]) => ({ edges: nodes.map((node) => ({ node })) });
const idNumber = (id: string) => id.split("/").at(-1)!;
const notFound = { userErrors: [{ field: ["id"], message: "Resource does not exist" }] };

function seed() {
  const [tote, mug] = [gid("Product", 1), gid("Product", 2)];
  const products: Product[] = [
    { id: tote, title: "Canvas tote", price: "20.00", stock: 10, published: true },
    { id: mug, title: "Ceramic mug", price: "12.50", stock: 4, published: true },
  ];
  const collections: Collection[] = [
    { id: gid("Collection", 1), title: "Summer", productIds: [tote], published: true },
  ];
  const customers: Customer[] = [
    { id: gid("Customer", 1), firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" },
  ];
  const orders: Order[] = [
    { id: gid("Order", 4), name: "#1004", daysAgo: 2, amount: "100.00", lines: [{ productId: tote, quantity: 2 }] },
    { id: gid("Order", 3), name: "#1003", daysAgo: 20, amount: "50.50", lines: [{ productId: mug, quantity: 5 }] },
    { id: gid("Order", 2), name: "#1002", daysAgo: 60, amount: "25", lines: [{ productId: tote, quantity: 1 }] },
    { id: gid("Order", 1), name: "#1001", daysAgo: 200, amount: "10", lines: [{ productId: mug, quantity: 1 }] },
  ];
  return { products, collections, customers, orders, draftOrders: [] as { id: string; input: unknown }[] };
}

export type StoreState = ReturnType<typeof seed>;

export class ShopifyStore {
  state = seed();
  private nextId = 100;

  reset() {
    this.state = seed();
  }

  /** Returns the GraphQL `data` payload for a named operation. */
  execute(operation: string, query: string, variables: Variables): unknown {
    const handler = this.handlers[operation];
    if (!handler) throw new Error(`Fake Shopify has no handler for ${operation}`);
    return handler(variables, query);
  }

  private newId(type: string) {
    return gid(type, this.nextId++);
  }

  private product = (id: string) => this.state.products.find((product) => product.id === id);
  private collection = (id: string) => this.state.collections.find((collection) => collection.id === id);
  private productByPart = (id: string) => this.product(gid("Product", idNumber(id)));

  private remove(list: { id: string }[], id: string, resultKey: string) {
    const index = list.findIndex((item) => item.id === id);
    if (index === -1) return { [resultKey]: null, ...notFound };
    list.splice(index, 1);
    return { [resultKey]: id, userErrors: [] };
  }

  private orderPage(orders: Order[], after: string | null) {
    const start = after ? Number(after) : 0;
    const end = start + ORDERS_PER_PAGE;
    const hasNextPage = end < orders.length;
    return {
      nodes: orders.slice(start, end).map((order) => ({
        id: order.id,
        totalPriceSet: { shopMoney: { amount: order.amount, currencyCode: "USD" } },
        lineItems: {
          nodes: order.lines.map(({ productId, quantity }) => ({ quantity, product: this.product(productId) ?? null })),
          pageInfo: { hasNextPage: false, endCursor: null },
        },
      })),
      pageInfo: { hasNextPage, endCursor: hasNextPage ? String(end) : null },
    };
  }

  private handlers: Record<string, (variables: Variables, query: string) => unknown> = {
    // Products and inventory
    ListProducts: () => ({
      products: edges(
        this.state.products.map(({ id, title, price, stock }) => ({
          id,
          title,
          variants: edges([
            {
              id: gid("ProductVariant", idNumber(id)),
              price,
              inventoryQuantity: stock,
              inventoryItem: { id: gid("InventoryItem", idNumber(id)) },
            },
          ]),
        }))
      ),
    }),
    CreateProduct: ({ input }) => {
      const product = { id: this.newId("Product"), title: input.title, price: "0.00", stock: 0, published: false };
      this.state.products.push(product);
      const variant = {
        id: gid("ProductVariant", idNumber(product.id)),
        inventoryItem: { id: gid("InventoryItem", idNumber(product.id)) },
      };
      return { productCreate: { product: { ...product, variants: edges([variant]) }, userErrors: [] } };
    },
    UpdateProduct: ({ input }) => {
      const product = this.product(input.id);
      if (!product) return { productUpdate: { product: null, ...notFound } };
      product.title = input.title;
      return { productUpdate: { product, userErrors: [] } };
    },
    UpdateVariantPrice: ({ productId, variants }) => {
      this.product(productId)!.price = variants[0].price;
      return { productVariantsBulkUpdate: { productVariants: variants, userErrors: [] } };
    },
    SetInventoryTracked: ({ id }) => ({
      inventoryItemUpdate: { inventoryItem: { id, tracked: true }, userErrors: [] },
    }),
    ActivateInventoryItem: ({ inventoryItemId, available }) => {
      this.productByPart(inventoryItemId)!.stock = available;
      return { inventoryActivate: { inventoryLevel: { id: "level", quantities: [] }, userErrors: [] } };
    },
    GetInventoryQuantity: ({ id }) => ({
      inventoryItem: {
        inventoryLevel: { quantities: [{ name: "available", quantity: this.productByPart(id)?.stock ?? 0 }] },
      },
    }),
    SetInventoryQuantities: ({ input }) => {
      const [{ inventoryItemId, quantity, changeFromQuantity }] = input.quantities;
      const product = this.productByPart(inventoryItemId)!;
      if (product.stock !== changeFromQuantity) {
        return { inventorySetQuantities: { userErrors: [{ field: [], message: "Stale quantity", code: "STALE" }] } };
      }
      product.stock = quantity;
      return { inventorySetQuantities: { userErrors: [] } };
    },
    DeleteProduct: ({ input }) => ({ productDelete: this.remove(this.state.products, input.id, "deletedProductId") }),
    PrimaryLocation: () => ({ locations: edges([{ id: gid("Location", 1) }]) }),

    // Publishing
    GetPublications: () => ({ publications: edges([{ id: gid("Publication", 1), name: "Online Store" }]) }),
    PublishToOnlineStore: ({ id }) => {
      const resource = this.product(id) ?? this.collection(id);
      if (!resource) return { publishablePublish: notFound };
      resource.published = true;
      return { publishablePublish: { userErrors: [] } };
    },

    // Collections
    ListCollections: () => ({ collections: edges(this.state.collections) }),
    CollectionCreate: ({ input }) => {
      const collection = { id: this.newId("Collection"), title: input.title, productIds: [], published: false };
      this.state.collections.push(collection);
      return { collectionCreate: { collection, userErrors: [] } };
    },
    UpdateCollection: ({ collection: input }) => {
      const collection = this.collection(input.id);
      if (!collection) return { collectionUpdate: { collection: null, ...notFound } };
      collection.title = input.title;
      return { collectionUpdate: { collection, userErrors: [] } };
    },
    DeleteCollection: ({ input }) => ({
      collectionDelete: this.remove(this.state.collections, input.id, "deletedCollectionId"),
    }),
    CollectionProducts: ({ id }) => {
      const collection = this.collection(id);
      if (!collection) return { collection: null };
      return {
        collection: {
          id,
          products: {
            nodes: collection.productIds.flatMap((productId) => {
              const product = this.product(productId);
              return product ? [{ id: product.id, title: product.title }] : [];
            }),
          },
        },
      };
    },
    AddProductsToCollection: ({ id, productIds }) => {
      const collection = this.collection(id);
      if (!collection) return { collectionAddProducts: { collection: null, ...notFound } };
      collection.productIds.push(...productIds);
      return { collectionAddProducts: { collection: { id }, userErrors: [] } };
    },
    RemoveProductsFromCollection: ({ id, productIds }) => {
      const collection = this.collection(id);
      if (!collection) return { collectionRemoveProducts: { job: null, ...notFound } };
      collection.productIds = collection.productIds.filter((productId) => !productIds.includes(productId));
      return { collectionRemoveProducts: { job: { id: gid("Job", 1), done: false }, userErrors: [] } };
    },

    // Customers
    CustomersCount: () => ({ customersCount: { count: this.state.customers.length } }),
    ListCustomers: () => ({
      customers: edges(
        this.state.customers.map(({ id, firstName, lastName, email }) => ({
          id,
          displayName: `${firstName} ${lastName}`,
          defaultEmailAddress: email ? { emailAddress: email } : null,
        }))
      ),
    }),
    CreateCustomer: ({ input }) => {
      const customer = { id: this.newId("Customer"), ...input };
      this.state.customers.push(customer);
      return { customerCreate: { customer: { id: customer.id }, userErrors: [] } };
    },
    DeleteCustomer: ({ input }) => ({
      customerDelete: this.remove(this.state.customers, input.id, "deletedCustomerId"),
    }),

    // Orders
    OrdersCount: () => ({ ordersCount: { count: this.state.orders.length } }),
    RecentOrders: (_, query) => ({
      orders: edges(
        this.state.orders.slice(0, Number(/first: (\d+)/.exec(query)![1])).map(({ name, amount }) => ({
          name,
          totalPriceSet: { shopMoney: { amount, currencyCode: "USD" } },
        }))
      ),
    }),
    RevenueByRange: ({ after, searchQuery }) => {
      const since = Date.parse(/created_at:>='([^']+)'/.exec(searchQuery)![1]);
      const orders = this.state.orders.filter(({ daysAgo }) => Date.now() - daysAgo * DAY_MS >= since);
      return { orders: this.orderPage(orders, after) };
    },
    TopProductOrders: ({ after }) => ({ orders: this.orderPage(this.state.orders, after) }),
    DraftOrderCreate: ({ input }) => {
      const draftOrder = { id: this.newId("DraftOrder"), input };
      this.state.draftOrders.push(draftOrder);
      return { draftOrderCreate: { draftOrder: { id: draftOrder.id, name: "#D1" }, userErrors: [] } };
    },
    DeleteDraftOrder: ({ input }) => ({
      draftOrderDelete: this.remove(this.state.draftOrders, input.id, "deletedId"),
    }),
  };
}
