import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

const chromium = "/opt/pw-browsers/chromium";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4177",
    viewport: { width: 1366, height: 768 },
    launchOptions: { args: ["--enable-unsafe-swiftshader"], ...(existsSync(chromium) ? { executablePath: chromium } : {}) },
  },
  webServer: { command: "npx vite preview --bypass-lock --host 127.0.0.1 --port 4177 --strictPort", url: "http://127.0.0.1:4177", reuseExistingServer: !process.env.CI },
});
