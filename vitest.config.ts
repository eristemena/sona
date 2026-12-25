import path from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Prefer the TypeScript sources over any compiled file next to them.
    extensions: [".ts", ".tsx", ".mjs", ".js", ".jsx", ".json"],
    alias: {
      "@sona/data": path.resolve(__dirname, "packages/data/src"),
      "@sona/domain": path.resolve(__dirname, "packages/domain/src"),
      "@sona/services": path.resolve(__dirname, "packages/services/src"),
    },
  },
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    exclude: ["**/node_modules/**", "**/dist/**", "**/out/**"],
    setupFiles: ["./tests/setup/vitest.setup.ts"],
    restoreMocks: true,
    clearMocks: true,
  },
});
