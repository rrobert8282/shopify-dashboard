// Preloaded into the app server: sends Shopify traffic to the fake store
// and blocks every other non-local request.
const { SHOPIFY_STORE_DOMAIN, FAKE_SHOPIFY_URL } = process.env;
const realFetch = globalThis.fetch;

globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);

  if (url.hostname === SHOPIFY_STORE_DOMAIN) {
    return realFetch(new URL(url.pathname, FAKE_SHOPIFY_URL), init);
  }

  if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw new Error(`Blocked external request to ${url.hostname}`);
  }

  return realFetch(input, init);
};
