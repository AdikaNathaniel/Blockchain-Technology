import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { local, sepolia } from "./scripts/deployment.js";

export default defineConfig(({ mode, command }) => {
  const hosted = mode === "sepolia" || process.env.VERCEL === "1";
  const deployment = mode === "test" ? null : hosted
    ? sepolia(loadEnv(mode, process.cwd()))
    : local(mode === "demo" && command === "serve");
  return {
    plugins: [react()],
    test: {
      environment: "jsdom",
      globalSetup: "./test/setup.js",
      testTimeout: 60000,
    },
    server: { host: "127.0.0.1", port: 5173, strictPort: true },
    define: mode === "test" ? {} : {
      __DEPLOYMENT__: JSON.stringify(deployment),
    },
  };
});
