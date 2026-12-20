function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
}
export async function onRequestPost({ request, env }) {
  try {
    const id = Number(new URL(request.url).searchParams.get("id"));
    if (!Number.isInteger(id) || id <= 0) return json({ error: "无效的文章 ID" }, 400);
    const existing = await env.DB.prepare("SELECT id FROM posts WHERE id = ?").bind(id).first();
    if (!existing) return json({ error: "文章不存在" }, 404);
    await env.DB.prepare("UPDATE posts SET likes = COALESCE(likes, 0) + 1 WHERE id = ?").bind(id).run();
    const row = await env.DB.prepare("SELECT COALESCE(likes, 0) AS likes FROM posts WHERE id = ?").bind(id).first();
    return json({ ok: true, id, likes: Number(row?.likes || 0) });
  } catch (e) {
    return json({ error: String(e.message || e) }, 500);
  }
}
