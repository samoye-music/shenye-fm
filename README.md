<p align="center">
  <img src="./logo.png" alt="深夜频段 · BY K" width="160" height="160" />
</p>

<h1 align="center">深夜频段 · BY K</h1>

<p align="center">写点代码、音乐，和深夜里值得留下的片段。</p>

<p align="center">
  <a href="https://shenye.indevs.in"><img alt="站点" src="https://img.shields.io/badge/站点-shenye.indevs.in-B87333" /></a>
  <a href="https://shenye.indevs.in/rss.xml"><img alt="RSS" src="https://img.shields.io/badge/RSS-订阅-B87333" /></a>
  <a href="https://shenye.indevs.in/sitemap.xml"><img alt="Sitemap" src="https://img.shields.io/badge/Sitemap-xml-B87333" /></a>
</p>

个人独立博客：技术、音乐与深夜随笔。没有算法和推送，全站跑在 Cloudflare Pages + D1 上。

- 站点：<https://shenye.indevs.in>
- RSS：<https://shenye.indevs.in/rss.xml>
- Sitemap：<https://shenye.indevs.in/sitemap.xml>
- 作者：K

## 分类

| 分类 | 写什么 |
| --- | --- |
| 技术 | 代码、工具、AI 与独立开发里的实际折腾 |
| 音乐 | 深夜适合循环的歌单与听感笔记 |
| 随笔 | 关于网页、写作和数字生活的短思考 |

> 博客不发日常，只留值得留下的片段。

## 最新文章

| 日期 | 分类 | 标题 | 简介 |
| --- | --- | --- | --- |
| 2026-12-22 | 技术 | [AI 技能热榜也能被刷爆：skills.sh 投毒事件给我们的三条提醒](https://shenye.indevs.in/?post=6) | 从 JFrog 披露的 skills.sh 供应链投毒事件出发，聊聊用 AI 技能/插件时要留意的三件事。 |
| 2026-12-20 | 技术 | [Orca 反超 VS Code 之后：先别急着养一支 AI 团队](https://shenye.indevs.in/?post=5) | Orca 标星反超 VS Code 之后，独立开发者该不该马上组一支 AI 团队？ |
| 2026-12-20 | 技术 | [折腾个人多源音乐站的几条心得](https://shenye.indevs.in/?post=1) | 聚合音源不难，决定体验的是自动切源、封面缓存和手机端单手操作的手感。 |
| 2026-12-14 | 音乐 | [十二月适合深夜循环的三首歌](https://shenye.indevs.in/?post=2) | 偏爱节奏慢一点、带点木吉他和环境底噪的曲子，工作或发呆都很合适。 |
| 2026-12-06 | 随笔 | [为什么我更喜欢轻量的静态网页](https://shenye.indevs.in/?post=3) | 不用维护复杂服务器，一份干净的 HTML 就能安安静静在线上跑很久。 |

## 技术栈

- **托管**：Cloudflare Pages + Pages Functions
- **数据**：Cloudflare D1（SQLite）
- **前端**：单文件 `index.html`（纯静态、无框架）
- **接口**：`functions/api/posts.js`（文章）、`functions/api/like.js`（点赞）、`functions/api/reactions.js`（表情）、`functions/api/comments.js`（留言）
- **订阅与发现**：`/rss.xml`（RSS 2.0）、`/sitemap.xml`、`/robots.txt`、`/llms.txt`（GEO 索引）、`/llms-full.txt`（全文版）
- **分享封面**：首页与每篇文章的 1200×630 PNG `og:image` —— 静态文件在 `og/`（`default.png`、`post-<id>.png`），由 `functions/og/[file].js` 提供并兜底默认图；新增/修改文章后运行 `python3 scripts/generate_og.py --missing-only` 生成对应 PNG 并推送部署（中文字体位于 `/workspace/assets/fonts`，缺失时脚本会自动下载）。旧版 `/api/og?id=<id>` 仍保留 SVG 输出。
