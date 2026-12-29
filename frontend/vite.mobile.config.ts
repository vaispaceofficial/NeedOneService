import { defineConfig, mergeConfig } from "vite";
import baseConfig from "./vite.config.ts";
import { fileURLToPath } from "node:url";

export default mergeConfig(
  baseConfig,
  defineConfig({
    build: {
      outDir: "mobile-dist",
      emptyOutDir: true,
      rollupOptions: {
        input: {
          index: fileURLToPath(new URL("./mobile.html", import.meta.url)),
        },
      },
    },
  })
);

