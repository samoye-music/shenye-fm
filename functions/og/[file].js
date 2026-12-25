// Serves 1200x630 PNG OG cards from the static /og/ folder, with a safe default fallback
// so a freshly published post without a generated card still has a valid image.
const HEADERS = {
  "Content-Type": "image/png",
  "Cache-Control": "public, max-age=3600, s-maxage=86400",
  "X-Content-Type-Options": "nosniff"
};

function isAllowed(name) {
  return name === "default.png" || /^post-\d+\.png$/.test(name);
}

async function fetchAsset(env, request, path) {
  const url = new URL(path, request.url);
  const res = await env.ASSETS.fetch(new Request(url.toString(), { method: "GET" }));
  if (!res.ok) return null;
  // The Pages SPA fallback answers missing paths with 200 + index.html; only accept real PNG assets.
  const type = res.headers.get("content-type") || "";
  if (!/^image\/png/i.test(type)) return null;
  return await res.arrayBuffer();
}

export async function onRequest({ request, env, params }) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { "Content-Type": "text/plain; charset=utf-8", Allow: "GET, HEAD" }
    });
  }
  const name = String((params && params.file) || "");
  if (!isAllowed(name)) {
    return new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
  try {
    let buf = await fetchAsset(env, request, `/og/${name}`);
    if (!buf && name !== "default.png") {
      buf = await fetchAsset(env, request, "/og/default.png");
    }
    if (!buf) {
      return new Response("Not found", {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
    return new Response(request.method === "HEAD" ? null : buf, {
      status: 200,
      headers: { ...HEADERS, "Content-Length": String(buf.byteLength) }
    });
  } catch (e) {
    return new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}
