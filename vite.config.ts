import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// base "./" zodat de build in elke submap of statische host werkt.
export default defineConfig({
  base: "./",
  plugins: [react()],
  test: { include: ["tests/unit/**/*.test.ts"] },
});
