import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
  },
  resolve: {
    alias: {
      "server-only": `${import.meta.dirname}/node_modules/server-only/empty.js`,
      "@": `${import.meta.dirname}/src`,
    },
  },
});
