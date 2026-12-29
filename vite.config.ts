import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    tanstackStart({
      srcDirectory: "apps/web",
      router: { generatedRouteTree: "../../.tanstack/routeTree.gen.ts" },
    }),
    react(),
  ],
  build: { assetsInlineLimit: 0 },
});
