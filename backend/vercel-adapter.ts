import { handleApiRequest } from "./core/handlers";
import type { BackendEnv } from "./core/security";

export function createVercelHandler() {
  return async function handler(request: Request): Promise<Response> {
    const env: BackendEnv = {
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      GROQ_API_KEY: process.env.GROQ_API_KEY,
      OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
      MISTRAL_API_KEY: process.env.MISTRAL_API_KEY,
      APP_ACCESS_KEY: process.env.APP_ACCESS_KEY,
      ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
      LOKI_URL: process.env.LOKI_URL,
      LOKI_USER: process.env.LOKI_USER,
      LOKI_PASSWORD: process.env.LOKI_PASSWORD,
      LOKI_TOKEN: process.env.LOKI_TOKEN,
      LOKI_BEARER_TOKEN: process.env.LOKI_BEARER_TOKEN,
      LOKI_TENANT_ID: process.env.LOKI_TENANT_ID,
    };
    return handleApiRequest(request, env);
  };
}
