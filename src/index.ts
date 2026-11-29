import { createApp } from "./interfaces/http.js";
import { D1Repository } from "./infrastructure/d1-repository.js";

/** Cloudflare Pages / Workers entrypoint. */
const app = createApp({
  repoFactory: (env) => (env.DB ? new D1Repository(env.DB) : null)
});

export default app;
