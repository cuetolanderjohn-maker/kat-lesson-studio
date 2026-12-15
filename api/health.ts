import { createVercelHandler } from "../backend/vercel-adapter";

const handler = createVercelHandler();
export const GET = handler;
export const OPTIONS = handler;
