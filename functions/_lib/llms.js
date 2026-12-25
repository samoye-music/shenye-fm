// Builders for /llms.txt and /llms-full.txt — public content only (no admin URLs, keys, emails or drafts).
import { SITE, SITE_NAME, SITE_DESC } from "./render.js";

const HEADERS = {
  "Content-Type": "text/plain; charset=utf-8",
  "Cache-Control": "public, max-age=600",
  "X-Content-Type-Options": "nosniff"
};

function clean(v) {
  return String(v === null || v === undefined ? "" : v).replace(/\s+/g, " ").trim();
}

function mdText(v) {
  return clean(v).replace(/[[\]]/g, (m) => "\\" + m);
}

function postUrl(p) {
  return `${SITE}/post/${encodeURIComponent(p.id)}`;
}

function bodyText(p) {
  return String(p.content || "")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join("\n\n");
}

function headerLines() {
  return [
    `# ${SITE_NAME} · BY K`,
    "",
    `> ${SITE_DESC}独立个人博客，内容定位「技术 / 音乐 / 随笔」，不写日常。`,
    "",
    `- 站点：${SITE}`,
    `- RSS：${SITE}/rss.xml`,
    `- 站点地图：${SITE}/sitemap.xml`,
    `- 全文版：${SITE}/llms-full.txt`,
    "- 作者：K",
    "- 语言：zh-CN",
    ""
  ];
}

export function buildLlmsIndex(posts) {
  const lines = [...headerLines(), "## 文章", ""];
  if (!posts.length) {
    lines.push("（暂时还没有文章）");
  } else {
    for (const p of posts) {
      const excerpt = clean(p.excerpt).slice(0, 120);
      lines.push(
        `- [${mdText(p.title)}](${postUrl(p)}): ${clean(p.tag)} · ${clean(p.date)}${excerpt ? ` — ${excerpt}` : ""}`
      );
    }
  }
  lines.push("");
  return lines.join("\n");
}

export function buildLlmsFull(posts) {
  const lines = [...headerLines(), "## 文章全文", ""];
  if (!posts.length) {
    lines.push("（暂时还没有文章）");
  }
  for (const p of posts) {
    lines.push(`### [${mdText(p.title)}](${postUrl(p)})`, "");
    lines.push(`- 分类：${clean(p.tag)}`);
    lines.push(`- 日期：${clean(p.date)}`);
    lines.push(`- 阅读时间：${clean(p.read)}`);
    lines.push(`- 链接：${postUrl(p)}`);
    if (clean(p.excerpt)) lines.push(`- 摘要：${clean(p.excerpt)}`);
    lines.push("");
    const body = bodyText(p);
    if (body) lines.push(body, "");
    if (clean(p.quote)) lines.push(`> 深夜金句：${clean(p.quote)}`, "");
    lines.push("---", "");
  }
  return lines.join("\n");
}

export function textResponse(body, request) {
  const method = request && request.method ? request.method : "GET";
  return new Response(method === "HEAD" ? null : body, { status: 200, headers: HEADERS });
}

export function textError(message, status = 500) {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
  });
}

export function methodNotAllowed() {
  return new Response("Method Not Allowed", {
    status: 405,
    headers: { "Content-Type": "text/plain; charset=utf-8", Allow: "GET, HEAD" }
  });
}
