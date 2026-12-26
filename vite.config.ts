import { defineConfig, loadEnv } from "vite";
import { backend } from "./lib/environment.js";
export default defineConfig(({mode})=>{
 const env = {...loadEnv(mode,process.cwd(),""), ...process.env};
 const target = backend(env);
 return {
   define:{
     "import.meta.env.VITE_CALENDAR_WRITE":JSON.stringify(target && env.VERCEL_ENV!=="production" && env.VITE_CALENDAR_WRITE==="enabled" ? "enabled" : ""),
     "import.meta.env.VITE_SUPABASE_URL":JSON.stringify(target?.url ?? ""),
     "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY":JSON.stringify(target?.key ?? ""),
   },
   build:{rolldownOptions:{input:{app:"index.html",teams:"teams-callback.html"}}}
 };
});
