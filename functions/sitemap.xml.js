const SITE = "https://shenye-fm.pages.dev";
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare("SELECT id, date FROM posts ORDER BY date DESC, id DESC").all();
    const posts = results || [];
    const urls = [
      `  <url>\n    <loc>${SITE}/</loc>${posts[0] ? `\n    <lastmod>${esc(posts[0].date)}</lastmod>` : ""}\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
      ...posts.map((p) => `  <url>\n    <loc>${esc(`${SITE}/?post=${encodeURIComponent(p.id)}`)}</loc>\n    <lastmod>${esc(p.date)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`)
    ].join("\n");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
    return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=600" } });
  } catch (e) {
    return new Response(`Sitemap unavailable: ${String(e.message || e)}`, { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
