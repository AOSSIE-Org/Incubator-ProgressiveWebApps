import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  timeout: 20000,
  reporter: "line",
  webServer: {
    command: "npm run preview",
    url: "http://127.0.0.1:4178/",
    reuseExistingServer: false,
  },
  use: { baseURL: "http://127.0.0.1:4178/" },
});
