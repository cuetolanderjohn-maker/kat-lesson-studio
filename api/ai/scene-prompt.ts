import { createVercelHandler } from "../../backend/vercel-adapter";

const handler = createVercelHandler();
export const POST = handler;
export const OPTIONS = handler;
