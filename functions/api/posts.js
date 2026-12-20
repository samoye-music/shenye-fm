function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
}
function isAuthorized(req, env) {
  const s = env.ADMIN_SECRET || "";
  return s && req.headers.get("Authorization") === `Bearer ${s}`;
}
function computeMeta(content, excerpt) {
  const clean = content.trim();
  const readTime = `${Math.max(1, Math.ceil(clean.length / 300))} 分钟`;
  let ex = (excerpt || "").trim();
  if (!ex) {
    const first = clean.split(/\r?\n/)[0] || "";
    ex = first.slice(0, 72) + (first.length > 72 ? "…" : "");
  }
  return { readTime, ex };
}
async function listAll(db) {
  const { results } = await db.prepare("SELECT id, title, tag, date, read_time AS read, excerpt, content, quote, COALESCE(likes, 0) AS likes FROM posts ORDER BY date DESC, id DESC").all();
  return results || [];
}
export async function onRequestGet({ env }) {
  try { return json({ posts: await listAll(env.DB) }); }
  catch (e) { return json({ error: String(e.message || e) }, 500); }
}
export async function onRequestPost({ request, env }) {
  if (!isAuthorized(request, env)) return json({ error: "站长口令不对或未设置" }, 401);
  let body = {};
  try { body = await request.json(); } catch { return json({ error: "请求格式有误" }, 400); }
  const title = (body.title || "").trim(), content = (body.content || "").trim();
  const tag = (body.tag || "随笔").trim(), quote = (body.quote || "").trim();
  const date = (body.date || new Date().toISOString().slice(0, 10)).trim();
  if (!title || !content) return json({ error: "标题和正文不能为空" }, 400);
  const { readTime, ex } = computeMeta(content, body.excerpt);
  const res = await env.DB.prepare("INSERT INTO posts (title, tag, date, read_time, excerpt, content, quote) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(title, tag, date, readTime, ex, content, quote).run();
  return json({ id: res.meta?.last_row_id, posts: await listAll(env.DB) }, 201);
}
export async function onRequestPut({ request, env }) {
  if (!isAuthorized(request, env)) return json({ error: "站长口令不对或未设置" }, 401);
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!id) return json({ error: "无效的文章 ID" }, 400);
  let body = {};
  try { body = await request.json(); } catch { return json({ error: "请求格式有误" }, 400); }
  const title = (body.title || "").trim(), content = (body.content || "").trim();
  const tag = (body.tag || "随笔").trim(), quote = (body.quote || "").trim();
  if (!title || !content) return json({ error: "标题和正文不能为空" }, 400);
  const { readTime, ex } = computeMeta(content, body.excerpt);
  await env.DB.prepare("UPDATE posts SET title = ?, tag = ?, read_time = ?, excerpt = ?, content = ?, quote = ? WHERE id = ?").bind(title, tag, readTime, ex, content, quote, id).run();
  return json({ posts: await listAll(env.DB) });
}
export async function onRequestDelete({ request, env }) {
  if (!isAuthorized(request, env)) return json({ error: "站长口令不对或未设置" }, 401);
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!id) return json({ error: "无效的文章 ID" }, 400);
  await env.DB.prepare("DELETE FROM posts WHERE id = ?").bind(id).run();
  return json({ posts: await listAll(env.DB) });
}
