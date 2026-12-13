import { defineConfig } from "vite";

// Relative base so the build works from any folder (itch.io, a desktop wrapper, a sub-path).
export default defineConfig({
  base: "./",
});
