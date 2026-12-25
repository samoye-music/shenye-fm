import { listPosts } from "./_lib/render.js";
import { buildLlmsIndex, textResponse, textError, methodNotAllowed } from "./_lib/llms.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed();
  try {
    const posts = await listPosts(env);
    return textResponse(buildLlmsIndex(posts), request);
  } catch (e) {
    return textError(`llms.txt unavailable: ${String(e.message || e)}`, 500);
  }
}
