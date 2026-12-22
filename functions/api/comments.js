import {
  ensureInteractionTables,
  formatTime,
  getComments,
  getIpHash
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

function isAuthorized(request, env) {
  const secret = env.ADMIN_SECRET || "";
  return Boolean(secret) && request.headers.get("Authorization") === `Bearer ${secret}`;
}

function parsePostId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : 0;
}

function cleanText(value) {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

function charLength(value) {
  return Array.from(String(value || "")).length;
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
    const comments = await getComments(env, postId);
    return json({ ok: true, post_id: postId, count: comments.length, comments });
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
    if (!postId) return json({ ok: false, error: "无效的文章 ID" }, 400);

    const content = cleanText(body.content);
    let nickname = cleanText(body.nickname);
    const length = charLength(content);
    if (!length) return json({ ok: false, error: "留言内容不能为空" }, 400);
    if (length > 300) return json({ ok: false, error: "留言最多 300 字" }, 400);
    if (!nickname) nickname = "夜航读者";
    if (charLength(nickname) > 20) return json({ ok: false, error: "称呼最多 20 个字" }, 400);

    if (!(await postExists(env, postId))) return json({ ok: false, error: "文章不存在" }, 404);

    await ensureInteractionTables(env);
    const ipHash = await getIpHash(request, "comments");
    const now = Math.floor(Date.now() / 1000);

    const recent = await env.DB.prepare(
      "SELECT COUNT(*) AS n, MAX(created_at) AS last FROM comments WHERE ip_hash = ? AND created_at > ?"
    )
      .bind(ipHash, now - 3600)
      .first();
    const recentCount = Number(recent && recent.n) || 0;
    const lastAt = Number(recent && recent.last) || 0;
    if (lastAt && lastAt > now - 15) {
      return json({ ok: false, error: "留言太快了，缓几秒再发～" }, 429);
    }
    if (recentCount >= 8) {
      return json({ ok: false, error: "这一小时留言有点多，稍后再来吧～" }, 429);
    }

    const result = await env.DB.prepare(
      "INSERT INTO comments (post_id, nickname, content, ip_hash, created_at) VALUES (?, ?, ?, ?, ?)"
    )
      .bind(postId, nickname, content, ipHash, now)
      .run();
    const newId = Number(result && result.meta && result.meta.last_row_id) || 0;
    const comments = await getComments(env, postId);
    const comment =
      comments.find((c) => c.id === newId) || {
        id: newId,
        nickname,
        content,
        created_at: now,
        time: formatTime(now)
      };
    return json({ ok: true, post_id: postId, comment, count: comments.length, comments }, 201);
  } catch (e) {
    return json({ ok: false, error: String((e && e.message) || e) }, 500);
  }
}

export async function onRequestDelete({ request, env }) {
  if (!isAuthorized(request, env)) {
    return json({ ok: false, error: "站长口令不对或未设置" }, 401);
  }
  try {
    const url = new URL(request.url);
    const id = Number(url.searchParams.get("id"));
    if (!Number.isInteger(id) || id <= 0) return json({ ok: false, error: "无效的留言 ID" }, 400);
    await ensureInteractionTables(env);
    const row = await env.DB.prepare("SELECT id, post_id FROM comments WHERE id = ?").bind(id).first();
    if (!row) return json({ ok: false, error: "留言不存在" }, 404);
    await env.DB.prepare("DELETE FROM comments WHERE id = ?").bind(id).run();
    const postId = Number(row.post_id);
    const comments = await getComments(env, postId);
    return json({ ok: true, deleted: id, post_id: postId, count: comments.length, comments });
  } catch (e) {
    return json({ ok: false, error: String((e && e.message) || e) }, 500);
  }
}
