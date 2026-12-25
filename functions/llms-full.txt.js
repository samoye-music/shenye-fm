import { listPosts } from "./_lib/render.js";
import { buildLlmsFull, textResponse, textError, methodNotAllowed } from "./_lib/llms.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed();
  try {
    const posts = await listPosts(env);
    return textResponse(buildLlmsFull(posts), request);
  } catch (e) {
    return textError(`llms-full.txt unavailable: ${String(e.message || e)}`, 500);
  }
}
