import { defineConfig } from "vite";

// Relative base so the build works from any folder (itch.io, a desktop wrapper, a sub-path).
export default defineConfig({
  base: "./",
  build: { target: "es2022" }, // top-level await in main.ts
});
