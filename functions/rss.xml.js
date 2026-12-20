const S="https://shenye.indevs.in";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const rfc=d=>{const t=new Date(d+"T00:00:00+08:00");return isNaN(t)?new Date().toUTCString():t.toUTCString()};
export async function onRequestGet({env}){
try{
const {results}=await env.DB.prepare("SELECT id, title, tag, date, excerpt, content FROM posts ORDER BY date DESC, id DESC LIMIT 30").all();
const posts=results||[];
const items=posts.map(p=>{const l=`${S}/?post=${p.id}`,t=String(p.content||"").replace(/\\n/g,"\n");return `<item><title>${esc(p.title)}</title><link>${esc(l)}</link><guid isPermaLink="true">${esc(l)}</guid><pubDate>${esc(rfc(p.date))}</pubDate><category>${esc(p.tag)}</category><description>${esc((p.excerpt?p.excerpt+"\n\n":"")+t)}</description></item>`}).join("\n");
const xml=`<?xml version="1.0" encoding="UTF-8"?><?xml-stylesheet type="text/xsl" href="/rss.xsl"?><rss version="2.0"><channel><title>${esc("深夜频段 · BY K")}</title><link>${S}/</link><description>${esc("写点代码、音乐，和深夜里值得留下的片段。")}</description><language>zh-CN</language><lastBuildDate>${esc(rfc(posts[0]?posts[0].date:new Date().toISOString().slice(0,10)))}</lastBuildDate>${items}</channel></rss>`;
return new Response(xml,{headers:{"Content-Type":"application/xml; charset=utf-8","Cache-Control":"public, max-age=600"}});
}catch(e){return new Response("RSS unavailable",{status:500})}
}
