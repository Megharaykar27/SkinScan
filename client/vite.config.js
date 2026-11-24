import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { port: 5175 },
  preview: { port: 5175 },
  build: { chunkSizeWarningLimit: 2000 }, // face-api bundles TensorFlow.js; it is lazy-loaded on the Scan page
});
