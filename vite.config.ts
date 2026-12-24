import { defineConfig } from "vite";
export default defineConfig({
  build: {
    rolldownOptions: {
      input: { app: "index.html", teams: "teams-callback.html" },
    },
  },
});
