// Shared rendering + helpers for 深夜频段 · BY K (Cloudflare Pages Functions + D1)

export const SITE = "https://shenye.indevs.in";
export const SITE_NAME = "深夜频段";
export const SITE_TITLE = "深夜频段 · BY K";
export const SITE_DESC = "写点代码、音乐，和深夜里值得留下的片段。";

export const REACTIONS = Object.freeze([
  { type: "resonate", label: "共鸣", icon: "✦" },
  { type: "useful", label: "实用", icon: "◈" },
  { type: "night", label: "晚安", icon: "☾" },
  { type: "save", label: "值得收藏", icon: "❖" }
]);

export const REACTION_TYPES = REACTIONS.map((r) => r.type);

const MARKERS = {
  seoStart: "<!-- SEO_START -->",
  seoEnd: "<!-- SEO_END -->",
  homeStart: "<!-- HOME_SSR_START -->",
  homeEnd: "<!-- HOME_SSR_END -->",
  articleStart: "<!-- ARTICLE_SSR_START -->",
  articleEnd: "<!-- ARTICLE_SSR_END -->",
  stateStart: "<!-- STATE_START -->",
  stateEnd: "<!-- STATE_END -->"
};

const HTML_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "public, max-age=0, must-revalidate",
  "X-Content-Type-Options": "nosniff"
};

export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function jsonForScript(data) {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function padNo(n) {
  return String(Number(n) || 0).padStart(2, "0");
}

export function likeCount(post) {
  return Number(post && post.likes) || 0;
}

export function normalizePost(post) {
  if (!post) return null;
  return {
    id: Number(post.id) || 0,
    title: String(post.title || ""),
    tag: String(post.tag || "随笔"),
    date: String(post.date || ""),
    read: String(post.read || post.read_time || "1 分钟"),
    excerpt: String(post.excerpt || ""),
    content: String(post.content || ""),
    quote: String(post.quote || ""),
    likes: Number(post.likes) || 0
  };
}

export function compactPost(post) {
  const p = normalizePost(post);
  if (!p) return null;
  return {
    id: p.id,
    title: p.title,
    tag: p.tag,
    date: p.date,
    read: p.read,
    excerpt: p.excerpt,
    quote: p.quote,
    likes: p.likes
  };
}

export function formatTime(sec) {
  const n = Number(sec);
  if (!Number.isFinite(n) || n <= 0) return "";
  const d = new Date(n * 1000 + 8 * 3600 * 1000);
  const p = (v) => String(v).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

export async function getIpHash(request, scope = "general") {
  const headers = request && request.headers ? request.headers : new Headers();
  const forwarded = headers.get("x-forwarded-for") || "";
  const ip =
    headers.get("cf-connecting-ip") ||
    forwarded.split(",")[0].trim() ||
    "anonymous";
  const data = new TextEncoder().encode(`${scope}|${ip}|shenye-fm-k-2026`);
  if (globalThis.crypto && crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", data);
    const bytes = new Uint8Array(digest).slice(0, 16);
    return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  // Extremely unlikely fallback (non-secure runtime): deterministic small hash.
  let h = 2166136261;
  const str = `${scope}|${ip}|shenye-fm-k-2026`;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/* ---------------------------------- D1 ---------------------------------- */

export async function listPosts(env) {
  const { results } = await env.DB.prepare(
    "SELECT id, title, tag, date, read_time AS read, excerpt, content, quote, COALESCE(likes, 0) AS likes FROM posts ORDER BY date DESC, id DESC"
  ).all();
  return (results || []).map(normalizePost);
}

export async function findPost(env, id) {
  const row = await env.DB.prepare(
    "SELECT id, title, tag, date, read_time AS read, excerpt, content, quote, COALESCE(likes, 0) AS likes FROM posts WHERE id = ?"
  )
    .bind(Number(id))
    .first();
  return row ? normalizePost(row) : null;
}

export async function ensureInteractionTables(env) {
  const statements = [
    `CREATE TABLE IF NOT EXISTS reactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      ip_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT 0,
      UNIQUE(post_id, type, ip_hash)
    )`,
    "CREATE INDEX IF NOT EXISTS idx_reactions_post ON reactions(post_id)",
    `CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      nickname TEXT NOT NULL DEFAULT '夜航读者',
      content TEXT NOT NULL,
      ip_hash TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL DEFAULT 0
    )`,
    "CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id, id)"
  ];
  if (typeof env.DB.batch === "function") {
    await env.DB.batch(statements.map((sql) => env.DB.prepare(sql)));
  } else {
    for (const sql of statements) await env.DB.prepare(sql).run();
  }
}

export async function getComments(env, postId) {
  const { results } = await env.DB.prepare(
    "SELECT id, nickname, content, created_at FROM comments WHERE post_id = ? ORDER BY id ASC"
  )
    .bind(Number(postId))
    .all();
  return (results || []).map((row) => ({
    id: Number(row.id),
    nickname: String(row.nickname || "夜航读者"),
    content: String(row.content || ""),
    created_at: Number(row.created_at) || 0,
    time: formatTime(row.created_at)
  }));
}

export async function getReactionState(env, postId, ipHash) {
  const counts = {};
  for (const t of REACTION_TYPES) counts[t] = 0;
  const { results } = await env.DB.prepare(
    "SELECT type, COUNT(*) AS n FROM reactions WHERE post_id = ? GROUP BY type"
  )
    .bind(Number(postId))
    .all();
  for (const row of results || []) {
    if (Object.prototype.hasOwnProperty.call(counts, row.type)) {
      counts[row.type] = Number(row.n) || 0;
    }
  }
  let mine = [];
  if (ipHash) {
    const res = await env.DB.prepare(
      "SELECT type FROM reactions WHERE post_id = ? AND ip_hash = ?"
    )
      .bind(Number(postId), ipHash)
      .all();
    mine = (res.results || []).map((r) => r.type).filter((t) => REACTION_TYPES.includes(t));
  }
  const total = REACTION_TYPES.reduce((sum, t) => sum + (counts[t] || 0), 0);
  return { counts, total, mine };
}

/* --------------------------------- Head --------------------------------- */

export const OG_DEFAULT_IMAGE = `${SITE}/og/default.png`;

function headBase({
  title,
  description,
  canonical,
  ogType = "website",
  ogImage = OG_DEFAULT_IMAGE,
  ogImageType = "image/png",
  ogImageWidth = "1200",
  ogImageHeight = "630",
  ogImageAlt = SITE_TITLE,
  twitterCard = "summary_large_image",
  robots = "index, follow",
  keywords = "深夜频段, 个人博客, K, 技术, 音乐, 随笔, 深夜电台",
  jsonLd = null,
  extra = ""
}) {
  const lines = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<meta name="keywords" content="${esc(keywords)}" />`,
    `<meta name="author" content="K" />`,
    `<meta name="robots" content="${esc(robots)}" />`,
    `<link rel="canonical" href="${esc(canonical)}" />`,
    `<meta property="og:type" content="${esc(ogType)}" />`,
    `<meta property="og:locale" content="zh_CN" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(canonical)}" />`,
    `<meta property="og:site_name" content="${esc(SITE_TITLE)}" />`,
    `<meta property="og:image" content="${esc(ogImage)}" />`,
    `<meta property="og:image:type" content="${esc(ogImageType)}" />`,
    `<meta property="og:image:width" content="${esc(ogImageWidth)}" />`,
    `<meta property="og:image:height" content="${esc(ogImageHeight)}" />`,
    `<meta property="og:image:alt" content="${esc(ogImageAlt)}" />`,
    `<meta name="twitter:card" content="${esc(twitterCard)}" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    `<meta name="twitter:image" content="${esc(ogImage)}" />`,
    `<meta name="twitter:image:alt" content="${esc(ogImageAlt)}" />`
  ];
  if (extra) lines.push(extra);
  if (jsonLd) {
    lines.push(`<script type="application/ld+json">${jsonForScript(jsonLd)}</script>`);
  }
  return lines.join("\n  ");
}

export function homeHead() {
  return headBase({
    title: SITE_TITLE,
    description: SITE_DESC,
    canonical: `${SITE}/`,
    ogType: "website",
    ogImage: OG_DEFAULT_IMAGE,
    ogImageAlt: `${SITE_TITLE} — ${SITE_DESC}`,
    twitterCard: "summary_large_image",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: SITE_TITLE,
      alternateName: SITE_NAME,
      description: SITE_DESC,
      url: `${SITE}/`,
      image: [OG_DEFAULT_IMAGE, `${SITE}/logo.png`],
      inLanguage: "zh-CN",
      author: { "@type": "Person", name: "K" },
      publisher: { "@type": "Person", name: "K" }
    }
  });
}

export function postCanonical(post) {
  return `${SITE}/post/${post.id}`;
}

export function postOgImage(post) {
  return `${SITE}/og/post-${post.id}.png`;
}

export function postHead(post) {
  const p = normalizePost(post);
  const canonical = postCanonical(p);
  const desc = String(p.excerpt || p.title || SITE_DESC).replace(/\s+/g, " ").trim().slice(0, 150);
  const title = `${p.title} · ${SITE_NAME}`;
  const og = postOgImage(p);
  const extra = [
    `<meta property="article:published_time" content="${esc(p.date)}" />`,
    `<meta property="article:section" content="${esc(p.tag)}" />`,
    `<meta property="article:author" content="K" />`
  ].join("\n  ");
  return headBase({
    title,
    description: desc,
    canonical,
    ogType: "article",
    ogImage: og,
    ogImageType: "image/png",
    ogImageWidth: "1200",
    ogImageHeight: "630",
    ogImageAlt: p.title,
    twitterCard: "summary_large_image",
    keywords: `深夜频段, ${p.tag}, ${p.title}, K, 个人博客`,
    extra,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: p.title,
      description: desc,
      image: [og, OG_DEFAULT_IMAGE, `${SITE}/logo.png`],
      datePublished: p.date,
      dateModified: p.date,
      inLanguage: "zh-CN",
      articleSection: p.tag,
      keywords: [p.tag, "深夜频段", "K"],
      url: canonical,
      mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
      author: { "@type": "Person", name: "K" },
      publisher: {
        "@type": "Person",
        name: "K",
        url: `${SITE}/`
      }
    }
  });
}

export function notFoundHead() {
  return headBase({
    title: `没有找到这篇文章 · ${SITE_NAME}`,
    description: "这篇文章可能已经下架或链接有误。",
    canonical: `${SITE}/`,
    robots: "noindex, follow"
  });
}

/* ------------------------------ HTML pieces ------------------------------ */

export function tagPill(tag) {
  const t = String(tag || "随笔");
  return `<span class="tag-pill" data-tag="${esc(t)}">${esc(t)}</span>`;
}

export function renderHomeContent(posts, notice) {
  const noticeHtml = notice
    ? `<div class="notice-bar sans" role="status">${esc(notice)}</div>`
    : "";
  if (!posts || !posts.length) {
    return `${noticeHtml}<div class="empty-tip sans">这个频道还没有文章，敬请期待～</div>`;
  }
  const [lead, ...rest] = posts;
  const leadHtml = `
    <article class="lead-card">
      <a class="lead-link" href="/post/${lead.id}">
        <div class="card-eyebrow mono">
          ${tagPill(lead.tag)}
          <span class="eyebrow-featured">FEATURED · 本期封面</span>
          <span class="card-no">NO.${padNo(lead.id)}</span>
        </div>
        <h2 class="lead-title">${esc(lead.title)}</h2>
        <p class="lead-excerpt">${esc(lead.excerpt)}</p>
        <div class="card-foot mono">
          <span>${esc(lead.date)}</span>
          <span class="foot-dot"></span>
          <span>${esc(lead.read)}</span>
          <span class="card-likes">♥ <span data-like-id="${lead.id}">${likeCount(lead)}</span></span>
          <span class="lead-more">阅读全文 <span class="arrow" aria-hidden="true">→</span></span>
        </div>
      </a>
    </article>`;
  const cardsHtml = rest.length
    ? `<div class="post-grid">${rest
        .map(
          (p, idx) => `
      <article class="post-card">
        <a class="post-card-link" href="/post/${p.id}">
          <span class="card-rule" aria-hidden="true"></span>
          <div class="card-eyebrow mono">
            ${tagPill(p.tag)}
            <span class="card-no">${padNo(idx + 2)}</span>
          </div>
          <h3 class="card-title">${esc(p.title)}</h3>
          <p class="card-excerpt">${esc(p.excerpt)}</p>
          <div class="card-foot mono">
            <span>${esc(p.date)}</span>
            <span class="foot-dot"></span>
            <span>${esc(p.read)}</span>
            <span class="card-likes">♥ <span data-like-id="${p.id}">${likeCount(p)}</span></span>
          </div>
        </a>
      </article>`
        )
        .join("")}
    </div>`
    : "";
  return `${noticeHtml}${leadHtml}${cardsHtml}`;
}

export function renderCommentsHtml(comments) {
  if (!comments || !comments.length) {
    return `<div class="comment-empty sans" id="commentEmpty">还没有留言，来说第一句吧。</div>`;
  }
  return comments
    .map(
      (c) => `
    <article class="comment-item">
      <div class="comment-head mono">
        <span class="comment-name">${esc(c.nickname || "夜航读者")}</span>
        <span class="comment-time">${esc(c.time || formatTime(c.created_at))}</span>
      </div>
      <p class="comment-text">${esc(c.content || "")}</p>
    </article>`
    )
    .join("");
}

export function renderArticleHtml({ post, posts, comments, reactionState }) {
  const p = normalizePost(post);
  const list = Array.isArray(posts) ? posts : [];
  const idx = list.findIndex((x) => x.id === p.id);
  const older = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;
  const newer = idx > 0 ? list[idx - 1] : null;

  const related = list
    .map((item, i) => ({ item, i, same: item.tag === p.tag ? 0 : 1 }))
    .filter((x) => x.item.id !== p.id)
    .sort((a, b) => a.same - b.same || a.i - b.i)
    .slice(0, 3)
    .map((x) => x.item);

  const rawContent = String(p.content || "").replace(/\\n/g, "\n").replace(/\r\n/g, "\n");
  const paras = rawContent
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const dropcapFirst = paras.length > 0 && /^[\u3400-\u9fff]/.test(paras[0]);

  const rs = reactionState || { counts: {}, total: 0, mine: [] };
  const mine = Array.isArray(rs.mine) ? rs.mine : [];
  const counts = rs.counts || {};
  const cmts = Array.isArray(comments) ? comments : [];

  const reactionButtons = REACTIONS.map((r) => {
    const active = mine.includes(r.type);
    return `<button class="reaction-btn${active ? " active" : ""}" type="button" data-type="${r.type}" aria-pressed="${active ? "true" : "false"}">
        <span class="reaction-icon" aria-hidden="true">${r.icon}</span>
        <span class="reaction-label">${esc(r.label)}</span>
        <span class="reaction-count" data-count-for="${r.type}">${Number(counts[r.type]) || 0}</span>
      </button>`;
  }).join("\n      ");

  const relatedHtml = related.length
    ? `<div class="related-grid">${related
        .map(
          (item) => `
      <a class="related-card" href="/post/${item.id}">
        <div class="related-meta mono">
          ${tagPill(item.tag)}
          <span>${esc(item.date)}</span>
        </div>
        <h3 class="related-title">${esc(item.title)}</h3>
        <span class="related-more mono">阅读 <span aria-hidden="true">→</span></span>
      </a>`
        )
        .join("")}
    </div>`
    : "";

  const prevHtml = older
    ? `<a class="article-nav-card prev" href="/post/${older.id}">
        <span class="article-nav-label mono">← 上一篇</span>
        <span class="article-nav-title">${esc(older.title)}</span>
      </a>`
    : `<span class="article-nav-card prev is-empty">
        <span class="article-nav-label mono">← 上一篇</span>
        <span class="article-nav-title sans">已经是最早的一篇了</span>
      </span>`;

  const nextHtml = newer
    ? `<a class="article-nav-card next" href="/post/${newer.id}">
        <span class="article-nav-label mono">下一篇 →</span>
        <span class="article-nav-title">${esc(newer.title)}</span>
      </a>`
    : `<span class="article-nav-card next is-empty">
        <span class="article-nav-label mono">下一篇 →</span>
        <span class="article-nav-title sans">已经是最新的一篇了</span>
      </span>`;

  return `
    <header class="article-head">
      <a class="back-link mono" href="/"><span aria-hidden="true">←</span> 返回目录 <span class="back-en">/ INDEX</span></a>
      <div class="article-kicker mono">
        ${tagPill(p.tag)}
        <span class="kicker-sep" aria-hidden="true"></span>
        <span>NO.${padNo(p.id)}</span>
        <span class="kicker-sep" aria-hidden="true"></span>
        <span>深夜频段 · BY K</span>
      </div>
      <h1 class="article-title">${esc(p.title)}</h1>
      ${p.excerpt ? `<p class="article-dek">${esc(p.excerpt)}</p>` : ""}
      <div class="article-byline mono">
        <span class="byline-author">BY K</span>
        <span class="byline-dot" aria-hidden="true"></span>
        <span>${esc(p.date)}</span>
        <span class="byline-dot" aria-hidden="true"></span>
        <span>${esc(p.read)}</span>
        <span class="byline-dot" aria-hidden="true"></span>
        <span>${likeCount(p)} 人喜欢</span>
      </div>
    </header>

    <div class="article-body" id="artBody">
      ${paras.map((t, i) => `<p${i === 0 && dropcapFirst ? ' class="dropcap"' : ""}>${esc(t)}</p>`).join("\n      ")}
      ${
        p.quote
          ? `<blockquote class="article-quote">
        <span class="quote-mark" aria-hidden="true">“</span>
        <p>${esc(p.quote)}</p>
        <cite>— K · 深夜频段</cite>
      </blockquote>`
          : ""
      }
    </div>

    <div class="article-actions">
      <button id="likeBtn" class="action-btn like-btn" type="button" aria-pressed="false">♥ 喜欢 <span id="likeCount">${likeCount(p)}</span></button>
      <button id="copyLinkBtn" class="action-btn" type="button">复制链接</button>
      <button id="posterBtn" class="action-btn poster-btn" type="button">✦ 生成金句海报</button>
      <span id="actionStatus" class="action-status sans" aria-live="polite"></span>
    </div>

    <section class="reaction-block" aria-label="读后反馈">
      <div class="reaction-intro">
        <div class="section-eyebrow mono">REACT · 读后共鸣</div>
        <div class="reaction-sub sans">不用登录，点一下就好</div>
      </div>
      <div id="reactionRow" class="reaction-row">
        ${reactionButtons}
      </div>
    </section>

    <section class="comments-block" id="comments">
      <div class="section-head">
        <h2 class="section-title">夜航留言</h2>
        <span class="section-count mono" id="commentCount">${cmts.length} 条</span>
      </div>
      <div id="commentList" class="comment-list">
        ${renderCommentsHtml(cmts)}
      </div>
      <form id="commentForm" class="comment-form" autocomplete="off">
        <div class="comment-form-row">
          <input id="commentNick" class="comment-input sans" name="nickname" type="text" maxlength="20" placeholder="称呼（选填，默认「夜航读者」）" aria-label="称呼" />
        </div>
        <div class="comment-form-row">
          <textarea id="commentContent" class="comment-textarea sans" name="content" rows="3" maxlength="300" placeholder="写下留言…（300 字以内）" aria-label="留言内容"></textarea>
        </div>
        <div class="comment-form-foot">
          <span id="commentCounter" class="comment-counter mono">0 / 300</span>
          <span id="commentStatus" class="comment-status sans" aria-live="polite"></span>
          <button id="commentSubmit" class="btn-primary sans" type="submit">留下这句话</button>
        </div>
      </form>
    </section>

    <section class="related-block" aria-label="相关文章">
      <div class="section-head">
        <h2 class="section-title">相关文章</h2>
        <span class="section-count mono">RELATED · 继续阅读</span>
      </div>
      ${relatedHtml}
    </section>

    <nav class="article-nav" aria-label="上一篇与下一篇">
      ${prevHtml}
      ${nextHtml}
    </nav>`;
}

/* ------------------------------ Injection ------------------------------ */

function setBetween(html, startMarker, endMarker, content) {
  const s = html.indexOf(startMarker);
  if (s === -1) return html;
  const e = html.indexOf(endMarker, s + startMarker.length);
  if (e === -1) return html;
  return html.slice(0, s + startMarker.length) + "\n" + content + "\n" + html.slice(e);
}

function stateScript(state) {
  return `<script>window.__SHENYE__ = ${jsonForScript(state)};</script>`;
}

export async function loadTemplate(env, request) {
  const base = request && request.url ? request.url : `${SITE}/`;
  const assetUrl = new URL("/index.html", base);
  const res = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: "GET" }));
  if (!res.ok) throw new Error(`Template unavailable (${res.status})`);
  return await res.text();
}

function htmlResponse(html, status = 200) {
  return new Response(html, { status, headers: HTML_HEADERS });
}

function fallbackPage(title, message) {
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${esc(
    title
  )}</title><style>body{margin:0;background:#111214;color:#F7F4EE;font-family:"Noto Serif SC",serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}p{color:#C89B5E;line-height:1.9}a{color:#C89B5E}</style></head><body><div><h1>${esc(
    title
  )}</h1><p>${esc(message)}</p><p><a href="/">← 返回深夜频段</a></p></div></body></html>`;
}

export async function renderHomePage(context, { posts = [], notice = "", status = 200 } = {}) {
  const { env, request } = context;
  try {
    let html = await loadTemplate(env, request);
    html = setBetween(html, MARKERS.seoStart, MARKERS.seoEnd, homeHead());
    html = setBetween(html, MARKERS.homeStart, MARKERS.homeEnd, renderHomeContent(posts, notice));
    html = setBetween(html, MARKERS.articleStart, MARKERS.articleEnd, "");
    html = setBetween(html, MARKERS.stateStart, MARKERS.stateEnd, stateScript({ view: "home", posts }));
    html = html.replace('<body data-view="home">', () => '<body data-view="home">');
    return htmlResponse(html, status);
  } catch (e) {
    return new Response(fallbackPage("深夜频段 · BY K", "页面暂时走神了，刷新一下再试试。"), {
      status: 500,
      headers: HTML_HEADERS
    });
  }
}

export async function renderPostPage(context, post, { posts = [], legacy = false } = {}) {
  const { env, request } = context;
  const p = normalizePost(post);
  let comments = [];
  let reactionState = { counts: {}, total: 0, mine: [] };
  try {
    const ipHash = await getIpHash(request, "reactions");
    await ensureInteractionTables(env);
    const [cmts, rs] = await Promise.all([
      getComments(env, p.id),
      getReactionState(env, p.id, ipHash)
    ]);
    comments = cmts;
    reactionState = rs;
  } catch (_) {
    // Interaction tables/queries are optional; the article itself still renders.
  }

  try {
    let html = await loadTemplate(env, request);
    html = setBetween(html, MARKERS.seoStart, MARKERS.seoEnd, postHead(p));
    html = setBetween(
      html,
      MARKERS.articleStart,
      MARKERS.articleEnd,
      renderArticleHtml({ post: p, posts, comments, reactionState })
    );
    html = setBetween(html, MARKERS.homeStart, MARKERS.homeEnd, "");
    const state = {
      view: "article",
      legacy: Boolean(legacy),
      post: compactPost(p),
      posts: (posts || []).map(compactPost),
      comments,
      reactions: reactionState
    };
    html = setBetween(html, MARKERS.stateStart, MARKERS.stateEnd, stateScript(state));
    html = html.replace('<body data-view="home">', () => '<body data-view="article">');
    return htmlResponse(html, 200);
  } catch (e) {
    return new Response(fallbackPage("深夜频段 · BY K", "页面暂时走神了，刷新一下再试试。"), {
      status: 500,
      headers: HTML_HEADERS
    });
  }
}

export async function renderNotFoundPage(context, posts = []) {
  const { env, request } = context;
  try {
    let html = await loadTemplate(env, request);
    html = setBetween(html, MARKERS.seoStart, MARKERS.seoEnd, notFoundHead());
    html = setBetween(
      html,
      MARKERS.homeStart,
      MARKERS.homeEnd,
      renderHomeContent(posts, "没有找到这篇文章，它可能已经下架，或者链接里的编号有误。")
    );
    html = setBetween(html, MARKERS.articleStart, MARKERS.articleEnd, "");
    html = setBetween(html, MARKERS.stateStart, MARKERS.stateEnd, stateScript({ view: "home", posts }));
    return htmlResponse(html, 404);
  } catch (e) {
    return new Response(fallbackPage("没有找到这篇文章", "回到首页继续收听吧。"), {
      status: 404,
      headers: HTML_HEADERS
    });
  }
}

/* ------------------------------ Handlers ------------------------------ */

export async function handleIndexGet(context) {
  const { env, request } = context;
  const url = new URL(request.url);
  const postParam = url.searchParams.get("post");
  try {
    const posts = await listPosts(env);
    if (postParam !== null && postParam !== "") {
      const id = Number(postParam);
      if (Number.isInteger(id) && id > 0) {
        const post = posts.find((p) => p.id === id);
        if (post) return await renderPostPage(context, post, { posts, legacy: true });
        return await renderHomePage(context, {
          posts,
          notice: "这篇文章已经找不到了，先回到目录继续收听吧。"
        });
      }
      return await renderHomePage(context, {
        posts,
        notice: "链接里的文章编号无效，先回到目录继续收听吧。"
      });
    }
    return await renderHomePage(context, { posts });
  } catch (e) {
    return new Response(fallbackPage("深夜频段 · BY K", "数据库暂时连接不上，稍后再试。"), {
      status: 500,
      headers: HTML_HEADERS
    });
  }
}

export async function handlePostGet(context) {
  const { env } = context;
  const id = Number(context.params && context.params.id);
  if (!Number.isInteger(id) || id <= 0) return await renderNotFoundPage(context);
  try {
    const posts = await listPosts(env);
    const post = posts.find((p) => p.id === id);
    if (!post) return await renderNotFoundPage(context, posts);
    return await renderPostPage(context, post, { posts, legacy: false });
  } catch (e) {
    return new Response(fallbackPage("深夜频段 · BY K", "数据库暂时连接不上，稍后再试。"), {
      status: 500,
      headers: HTML_HEADERS
    });
  }
}
