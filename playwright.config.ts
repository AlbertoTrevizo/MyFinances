import { defineConfig } from "@playwright/test";
import { browserUrl as baseURL, checkTestUrl } from "./scripts/test-url.mjs";

checkTestUrl(process.env.DATABASE_URL);
checkTestUrl(process.env.DIRECT_URL);
const { hostname, port } = new URL(baseURL);
const cwd = process.env.E2E_DIR;
if (!cwd || !/^\.e2e-build-[\w-]+$/.test(cwd) || process.env.APP_URL !== baseURL) {
  throw new Error("Run browser tests through npm run test:e2e");
}

export default defineConfig({
  testDir: "./e2e",
  testMatch: "*.spec.ts",
  fullyParallel: true,
  workers: 4,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  webServer: {
    cwd,
    command: `node ../node_modules/next/dist/bin/next start -H ${hostname} -p ${port}`,
    url: baseURL + "/login",
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
  },
  use: {
    baseURL, channel: "chrome", locale: "es-MX",
    trace: "retain-on-failure", screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "phone", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
