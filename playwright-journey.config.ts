import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  timeout: 60000,
  use: {
    baseURL: "http://localhost:3777",
    trace: "off",
  },
  projects: [{ name: "chromium", use: { launchOptions: { executablePath: "/opt/pw-browsers/chromium" } } }],
});
