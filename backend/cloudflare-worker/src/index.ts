import { handleApiRequest } from "../../core/handlers";
import type { BackendEnv } from "../../core/security";

export default {
  async fetch(request: Request, env: BackendEnv): Promise<Response> {
    return handleApiRequest(request, env);
  },
};
