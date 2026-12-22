import { SITE, SITE_NAME, SITE_TITLE, SITE_DESC, esc, findPost, normalizePost, padNo } from "../_lib/render.js";

const W = 1200;
const H = 630;

function charUnits(ch) {
  if (!ch) return 0;
  if (/\s/.test(ch)) return 0.34;
  if (/[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F]/.test(ch)) return 1;
  if (/[A-Z]/.test(ch)) return 0.7;
  if (/[a-z0-9]/.test(ch)) return 0.58;
  if (/[.,:;'!|]/.test(ch)) return 0.32;
  return 0.56;
}

function textUnits(text) {
  return Array.from(String(text || "")).reduce((sum, ch) => sum + charUnits(ch), 0);
}

function wrapByUnits(text, maxUnits, maxLines) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const tokens = clean.match(/[A-Za-z0-9][A-Za-z0-9_\-./:@#%+]*|\s+|[^\sA-Za-z0-9]/g) || [];
  const lines = [];
  let line = "";
  let lineUnits = 0;

  const pushLine = () => {
    const trimmed = line.replace(/\s+$/, "");
    if (trimmed) lines.push(trimmed);
    line = "";
    lineUnits = 0;
  };

  for (const tok of tokens) {
    if (/^\s+$/.test(tok)) {
      if (line && !/\s$/.test(line)) {
        line += " ";
        lineUnits += 0.34;
      }
      continue;
    }
    const tokUnits = textUnits(tok);
    if (lineUnits + tokUnits <= maxUnits) {
      line += tok;
      lineUnits += tokUnits;
      continue;
    }
    if (line.trim()) pushLine();
    if (tokUnits <= maxUnits) {
      line = tok;
      lineUnits = tokUnits;
      continue;
    }
    // Break a single oversized token character by character.
    for (const ch of Array.from(tok)) {
      const u = charUnits(ch);
      if (lineUnits + u > maxUnits && line) pushLine();
      line += ch;
      lineUnits += u;
    }
  }
  if (line.trim()) pushLine();

  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > 1 && textUnits(last + "…") > maxUnits) {
      last = Array.from(last).slice(0, -1).join("");
    }
    kept[maxLines - 1] = last.replace(/\s+$/, "") + "…";
    return kept;
  }
  return lines;
}

function buildSvg(post) {
  const p = post ? normalizePost(post) : null;
  const isPost = Boolean(p);
  const tag = isPost ? p.tag : "LATE NIGHT";
  const title = isPost ? p.title : SITE_DESC;
  const quote = isPost && p.quote ? p.quote : isPost ? p.excerpt || p.title : "写点代码、音乐，和深夜里值得留下的片段。";
  const dateLine = isPost ? `${p.date} · ${p.read}` : "FM 00.4 · LATE NIGHT EDITION";
  const serial = isPost ? `NO.${padNo(p.id)}` : "VOL.01";

  const titleUnits = textUnits(title);
  const titleSize = titleUnits <= 12 ? 78 : titleUnits <= 20 ? 68 : titleUnits <= 32 ? 58 : 50;
  const titleMaxUnits = 996 / titleSize;
  const titleLines = wrapByUnits(title, titleMaxUnits, 3);
  const titleLineHeight = Math.round(titleSize * 1.28);
  // Anchor title block so 1–3 line titles look balanced in the upper-middle area.
  const titleStartY = titleLines.length >= 3 ? 254 : titleLines.length === 2 ? 280 : 306;
  const titleSvg = titleLines
    .map(
      (line, i) =>
        `<text x="84" y="${titleStartY + i * titleLineHeight}" font-family="'Noto Serif SC','Songti SC','SimSun',serif" font-size="${titleSize}" font-weight="700" fill="#F7F4EE" letter-spacing="0.5">${esc(line)}</text>`
    )
    .join("\n  ");

  const quoteSize = 25;
  const quoteMaxUnits = 988 / quoteSize;
  const quoteLines = wrapByUnits(`“${quote}”`, quoteMaxUnits, 2);
  const quoteLineHeight = 36;
  const quoteLastY = 506;
  const quoteFirstY = quoteLastY - (quoteLines.length - 1) * quoteLineHeight;
  const quoteTop = quoteFirstY - 24;
  const quoteBottom = quoteLastY + 10;
  const quoteSvg = quoteLines
    .map(
      (line, i) =>
        `<text x="108" y="${quoteFirstY + i * quoteLineHeight}" font-family="'Noto Serif SC','Songti SC','SimSun',serif" font-size="${quoteSize}" font-weight="500" fill="#D6AE74">${esc(line)}</text>`
    )
    .join("\n  ");

  const pillText = isPost ? tag : "FM 00.4";
  const pillWidth = Math.max(76, Math.round(textUnits(pillText) * 17 + 42));
  const pillX = 84;
  const pillY = 186;
  const pillH = 34;
  const footerLeft = isPost ? `shenye.indevs.in/post/${p.id}` : "shenye.indevs.in";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
  <defs>
    <radialGradient id="glow" cx="82%" cy="8%" r="78%">
      <stop offset="0%" stop-color="#C89B5E" stop-opacity="0.22" />
      <stop offset="46%" stop-color="#C89B5E" stop-opacity="0.055" />
      <stop offset="100%" stop-color="#111214" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="glow2" cx="4%" cy="104%" r="60%">
      <stop offset="0%" stop-color="#C89B5E" stop-opacity="0.10" />
      <stop offset="100%" stop-color="#111214" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="goldline" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#C89B5E" stop-opacity="0.1" />
      <stop offset="50%" stop-color="#C89B5E" stop-opacity="0.85" />
      <stop offset="100%" stop-color="#C89B5E" stop-opacity="0.1" />
    </linearGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="#111214" />
  <rect width="${W}" height="${H}" fill="url(#glow)" />
  <rect width="${W}" height="${H}" fill="url(#glow2)" />

  <rect x="40" y="40" width="1120" height="550" fill="none" stroke="#C89B5E" stroke-opacity="0.5" stroke-width="1.5" />
  <g stroke="#C89B5E" stroke-width="2" stroke-opacity="0.95" fill="none">
    <path d="M58 80 V58 H80" />
    <path d="M1120 58 H1142 V80" />
    <path d="M58 550 V572 H80" />
    <path d="M1120 572 H1142 V550" />
  </g>

  <!-- K monogram mark -->
  <rect x="84" y="80" width="58" height="58" fill="#0C0D10" stroke="#C89B5E" stroke-opacity="0.55" stroke-width="1.2" />
  <text x="113" y="123" text-anchor="middle" font-family="'Bodoni Moda','Didot','Times New Roman',serif" font-size="40" font-weight="700" fill="#F7F4EE">K</text>
  <line x1="99" y1="127" x2="128" y2="92" stroke="#C89B5E" stroke-width="1.6" />

  <!-- Brand -->
  <text x="162" y="103" font-family="'Noto Serif SC','Songti SC','SimSun',serif" font-size="22" font-weight="700" fill="#F7F4EE" letter-spacing="5">${esc(SITE_TITLE)}</text>
  <text x="162" y="127" font-family="'JetBrains Mono','SFMono-Regular',Consolas,monospace" font-size="11" fill="#C89B5E" letter-spacing="4">FM 00.4 · LATE NIGHT EDITION</text>

  <!-- Top right -->
  <text x="1116" y="101" text-anchor="end" font-family="'JetBrains Mono','SFMono-Regular',Consolas,monospace" font-size="12" fill="#C89B5E" letter-spacing="4">${esc(serial)}</text>
  <text x="1116" y="125" text-anchor="end" font-family="'JetBrains Mono','SFMono-Regular',Consolas,monospace" font-size="12" fill="#8E897F" letter-spacing="2">${esc(dateLine)}</text>

  <line x1="84" y1="158" x2="1116" y2="158" stroke="#F7F4EE" stroke-opacity="0.14" stroke-width="1" />

  <!-- Category pill + date -->
  <rect x="${pillX}" y="${pillY}" width="${pillWidth}" height="${pillH}" rx="1.5" fill="#C89B5E" fill-opacity="0.10" stroke="#C89B5E" stroke-opacity="0.55" stroke-width="1" />
  <text x="${pillX + pillWidth / 2}" y="${pillY + 22}" text-anchor="middle" font-family="'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif" font-size="15" font-weight="600" fill="#D6AE74" letter-spacing="1.5">${esc(pillText)}</text>
  <text x="${pillX + pillWidth + 20}" y="${pillY + 22}" font-family="'JetBrains Mono','SFMono-Regular',Consolas,monospace" font-size="13" fill="#9D988E" letter-spacing="1.5">${esc(isPost ? `${p.date} · ${p.read}` : dateLine)}</text>

  <!-- Title -->
  ${titleSvg}

  <!-- Pull quote -->
  <rect x="84" y="${quoteTop}" width="2" height="${quoteBottom - quoteTop}" fill="#C89B5E" fill-opacity="0.85" />
  ${quoteSvg}

  <line x1="84" y1="536" x2="1116" y2="536" stroke="url(#goldline)" stroke-width="1" />
  <text x="84" y="566" font-family="'JetBrains Mono','SFMono-Regular',Consolas,monospace" font-size="15" fill="#C89B5E" letter-spacing="2.5">${esc(footerLeft)}</text>
  <text x="1116" y="566" text-anchor="end" font-family="'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif" font-size="12" fill="#8E897F" letter-spacing="2.5">${esc(SITE_NAME)} · BY K</text>
</svg>`;
}

export async function onRequestGet({ request, env }) {
  let post = null;
  try {
    const id = Number(new URL(request.url).searchParams.get("id"));
    if (Number.isInteger(id) && id > 0) {
      post = await findPost(env, id);
    }
  } catch (_) {
    post = null;
  }
  const svg = buildSvg(post);
  return new Response(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
