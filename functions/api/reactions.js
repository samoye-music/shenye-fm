import {
  REACTION_TYPES,
  ensureInteractionTables,
  getIpHash,
  getReactionState
} from "../_lib/render.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function parsePostId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : 0;
}

async function postExists(env, id) {
  const row = await env.DB.prepare("SELECT id FROM posts WHERE id = ?").bind(id).first();
  return Boolean(row);
}

export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const postId = parsePostId(url.searchParams.get("post_id") || url.searchParams.get("id"));
    if (!postId) return json({ ok: false, error: "无效的文章 ID" }, 400);
    await ensureInteractionTables(env);
    const ipHash = await getIpHash(request, "reactions");
    const state = await getReactionState(env, postId, ipHash);
    return json({ ok: true, post_id: postId, ...state });
  } catch (e) {
    return json({ ok: false, error: String((e && e.message) || e) }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    let body = {};
    try {
      body = await request.json();
    } catch (_) {
      return json({ ok: false, error: "请求格式有误" }, 400);
    }
    const url = new URL(request.url);
    const postId = parsePostId(body.post_id ?? body.postId ?? url.searchParams.get("post_id"));
    const type = String(body.type || "").trim();
    if (!postId) return json({ ok: false, error: "无效的文章 ID" }, 400);
    if (!REACTION_TYPES.includes(type)) return json({ ok: false, error: "无效的反应类型" }, 400);
    if (!(await postExists(env, postId))) return json({ ok: false, error: "文章不存在" }, 404);

    await ensureInteractionTables(env);
    const ipHash = await getIpHash(request, "reactions");
    const result = await env.DB.prepare(
      "INSERT OR IGNORE INTO reactions (post_id, type, ip_hash, created_at) VALUES (?, ?, ?, ?)"
    )
      .bind(postId, type, ipHash, Math.floor(Date.now() / 1000))
      .run();
    const changed = Number(result && result.meta && result.meta.changes) || 0;
    const state = await getReactionState(env, postId, ipHash);
    return json({
      ok: true,
      post_id: postId,
      type,
      already: changed === 0,
      ...state
    });
  } catch (e) {
    return json({ ok: false, error: String((e && e.message) || e) }, 500);
  }
}
