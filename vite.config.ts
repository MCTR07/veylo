import { defineConfig, loadEnv } from "vite";
import {
  backend,
  stagingAuth,
  verifyWorkspaceSession,
  taskSyncEnabled,
  taskWriteEnabled,
} from "./lib/environment.js";
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  const target = backend(env);
  const auth = stagingAuth(env);
  return {
    plugins: [
      {
        name: "veylo-entry-preload",
        transformIndexHtml(_html, context) {
          if (context.path !== "/index.html") return;
          const tags = [];
          if (target)
            tags.push({
              tag: "link",
              attrs: {
                rel: "preconnect",
                href: target.url,
                crossorigin: "anonymous",
              },
            });
          for (const part of Object.values(context.bundle ?? {})) {
            if (
              part.type === "chunk" &&
              part.facadeModuleId?.endsWith("/src/main.tsx")
            )
              tags.push({
                tag: "link",
                attrs: {
                  rel: "modulepreload",
                  href: "/" + part.fileName,
                  crossorigin: "anonymous",
                },
              });
          }
          return tags;
        },
      },
    ],
    define: {
      "import.meta.env.VITE_CHECK_WORKSPACE_SESSION": JSON.stringify(
        verifyWorkspaceSession(env) ? "required" : "fixture",
      ),
      "import.meta.env.VITE_PASSKEYS": JSON.stringify(
        auth.passkeys ? "enabled" : "",
      ),
      "import.meta.env.VITE_APP_GRANTS": JSON.stringify(
        auth.grants ? "enabled" : "",
      ),
      "import.meta.env.VITE_TASK_SYNC": JSON.stringify(
        taskSyncEnabled(env) ? "enabled" : "",
      ),
      "import.meta.env.VITE_TASK_WRITE": JSON.stringify(
        taskWriteEnabled(env) ? "enabled" : "",
      ),
      "import.meta.env.VITE_CALENDAR_WRITE": JSON.stringify(
        target &&
          env.VERCEL_ENV !== "production" &&
          env.VITE_CALENDAR_WRITE === "enabled"
          ? "enabled"
          : "",
      ),
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(target?.url ?? ""),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(
        target?.key ?? "",
      ),
    },
    build: {
      rolldownOptions: {
        input: {
          app: "index.html",
          teams: "teams-callback.html",
          googleTask: "google-task-callback.html",
          microsoftTask: "microsoft-task-callback.html",
        },
      },
    },
  };
});
