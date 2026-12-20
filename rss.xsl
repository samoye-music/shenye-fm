<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>

  <xsl:variable name="feedUrl" select="concat(rss/channel/link, 'rss.xml')"/>

  <xsl:template match="/">
    <html xmlns="http://www.w3.org/1999/xhtml" lang="zh-CN">
      <head>
        <meta charset="UTF-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>
        <meta name="color-scheme" content="light dark"/>
        <meta name="theme-color" content="#F4F1EA" media="(prefers-color-scheme: light)"/>
        <meta name="theme-color" content="#0C0D10" media="(prefers-color-scheme: dark)"/>
        <title><xsl:value-of select="rss/channel/title"/> · RSS</title>
        <style>
          :root {
            --ground: #F4F1EA;
            --surface: #ECE8DF;
            --card: #FBFAF6;
            --ink: #141311;
            --muted: #656058;
            --faint: #9B958B;
            --rule: rgba(20, 19, 17, 0.12);
            --accent: #B87333;
            --accent-soft: rgba(184, 115, 51, 0.12);
            --btn-bg: #141311;
            --btn-ink: #F4F1EA;
            --ok: #2F7D4F;
          }
          @media (prefers-color-scheme: dark) {
            :root {
              --ground: #0C0D10;
              --surface: #15171C;
              --card: #121419;
              --ink: #EAE6DF;
              --muted: #9D988E;
              --faint: #646058;
              --rule: rgba(234, 230, 223, 0.11);
              --accent: #D89B56;
              --accent-soft: rgba(216, 155, 86, 0.14);
              --btn-bg: #EAE6DF;
              --btn-ink: #0C0D10;
              --ok: #6FCF97;
            }
          }
          * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
          html { background: var(--ground); }
          body {
            margin: 0;
            background: var(--ground);
            color: var(--ink);
            font-family: "Noto Serif SC", "Songti SC", "STSong", "PingFang SC", serif;
            line-height: 1.7;
            -webkit-font-smoothing: antialiased;
            padding-bottom: calc(40px + env(safe-area-inset-bottom));
          }
          .wrap {
            max-width: 680px;
            margin: 0 auto;
            padding: calc(22px + env(safe-area-inset-top)) 18px 28px;
          }
          .mono, .sans {
            font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          }
          .sans { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Helvetica Neue", sans-serif; }

          .masthead {
            border-bottom: 1px solid var(--ink);
            padding-bottom: 16px;
            margin-bottom: 18px;
          }
          .kicker {
            display: flex;
            align-items: center;
            gap: 8px;
            margin: 0 0 12px;
            font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 11px;
            letter-spacing: 0.12em;
            text-transform: uppercase;
            color: var(--accent);
          }
          .dot {
            width: 6px; height: 6px; border-radius: 50%;
            background: var(--accent);
            display: inline-block;
          }
          .site-title {
            margin: 0;
            font-family: "Bodoni Moda", "Noto Serif SC", "Songti SC", Georgia, serif;
            font-size: clamp(30px, 8vw, 42px);
            font-weight: 700;
            letter-spacing: -0.02em;
            line-height: 1.12;
          }
          .site-sub {
            margin: 8px 0 0;
            font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
            font-size: 14px;
            color: var(--muted);
          }

          .sub-card {
            background: var(--surface);
            border: 1px solid var(--rule);
            border-radius: 16px;
            padding: 16px;
            margin-bottom: 26px;
          }
          .sub-label {
            font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
            font-size: 11px;
            font-weight: 600;
            letter-spacing: 0.1em;
            text-transform: uppercase;
            color: var(--muted);
            margin: 0 0 8px;
          }
          .feed-url {
            display: block;
            background: var(--card);
            border: 1px dashed var(--rule);
            border-radius: 10px;
            padding: 11px 12px;
            font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
            font-size: 13px;
            line-height: 1.45;
            color: var(--ink);
            word-break: break-all;
            overflow-wrap: anywhere;
            -webkit-user-select: all;
            user-select: all;
          }
          .actions {
            display: flex;
            gap: 10px;
            margin-top: 12px;
            flex-wrap: wrap;
          }
          .btn {
            appearance: none;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 46px;
            padding: 0 20px;
            border-radius: 999px;
            font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
            font-size: 14px;
            font-weight: 600;
            text-decoration: none;
            cursor: pointer;
            transition: transform 120ms ease-out, background-color 160ms ease-out, border-color 160ms ease-out, color 160ms ease-out;
          }
          .btn:active { transform: scale(0.97); }
          .btn-primary {
            flex: 1 1 190px;
            border: 1px solid var(--btn-bg);
            background: var(--btn-bg);
            color: var(--btn-ink);
          }
          .btn-primary.copied {
            background: var(--ok);
            border-color: var(--ok);
            color: #FFFFFF;
          }
          .btn-ghost {
            flex: 0 0 auto;
            border: 1px solid var(--rule);
            background: transparent;
            color: var(--ink);
          }
          .sub-hint {
            margin: 10px 0 0;
            font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
            font-size: 12px;
            color: var(--muted);
            line-height: 1.6;
          }
          .sub-hint.status { color: var(--ok); min-height: 0; }

          .section-head {
            display: flex;
            align-items: baseline;
            justify-content: space-between;
            gap: 12px;
            margin: 0 0 4px;
          }
          .section-title {
            margin: 0;
            font-size: 15px;
            font-weight: 700;
            letter-spacing: 0.04em;
          }
          .section-count {
            font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 11px;
            color: var(--faint);
            letter-spacing: 0.08em;
          }

          .posts { list-style: none; margin: 0; padding: 0; }
          .post-item { border-bottom: 1px solid var(--rule); }
          .post-item:last-child { border-bottom: none; }
          .post {
            display: block;
            padding: 16px 2px 17px;
            color: var(--ink);
            text-decoration: none;
          }
          .post:active .post-title { color: var(--accent); }
          .post-top {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-wrap: wrap;
          }
          .tag {
            display: inline-block;
            padding: 1px 9px 2px;
            border-radius: 999px;
            background: var(--accent-soft);
            color: var(--accent);
            font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
            font-size: 11px;
            font-weight: 600;
            letter-spacing: 0.04em;
            line-height: 1.6;
          }
          .date {
            font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 11px;
            color: var(--faint);
            letter-spacing: 0.04em;
            font-variant-numeric: tabular-nums;
          }
          .post-title {
            margin: 7px 0 5px;
            font-size: 17px;
            font-weight: 600;
            line-height: 1.45;
            letter-spacing: 0.01em;
            transition: color 140ms ease-out;
          }
          .post-excerpt {
            margin: 0;
            font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
            font-size: 13px;
            line-height: 1.68;
            color: var(--muted);
            display: -webkit-box;
            -webkit-line-clamp: 3;
            -webkit-box-orient: vertical;
            overflow: hidden;
          }
          .empty {
            padding: 24px 0;
            color: var(--muted);
            font-size: 14px;
          }

          .foot {
            margin-top: 26px;
            padding-top: 16px;
            border-top: 1px solid var(--rule);
            font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
            font-size: 12px;
            color: var(--faint);
            line-height: 1.7;
            display: flex;
            justify-content: space-between;
            gap: 12px;
            flex-wrap: wrap;
          }
          .foot a { color: var(--muted); text-decoration: none; border-bottom: 1px solid var(--rule); }
        </style>
      </head>
      <body>
        <div class="wrap">
          <header class="masthead">
            <p class="kicker"><span class="dot"></span>RSS FEED · 深夜频段</p>
            <h1 class="site-title"><xsl:value-of select="rss/channel/title"/></h1>
            <p class="site-sub"><xsl:value-of select="rss/channel/description"/></p>
          </header>

          <section class="sub-card" aria-label="RSS 订阅">
            <p class="sub-label">RSS 订阅地址</p>
            <code class="feed-url" id="feedUrl"><xsl:value-of select="$feedUrl"/></code>
            <div class="actions">
              <button type="button" class="btn btn-primary" id="copyBtn">复制订阅链接</button>
              <a class="btn btn-ghost" href="{rss/channel/link}">打开博客</a>
            </div>
            <p class="sub-hint">复制后粘贴到任意 RSS 阅读器（如 Feedly、Inoreader、NetNewsWire、Reeder）即可订阅。</p>
            <p class="sub-hint status" id="copyStatus" role="status" aria-live="polite"></p>
          </section>

          <main>
            <div class="section-head">
              <h2 class="section-title">最新文章</h2>
              <span class="section-count">LATEST <xsl:value-of select="count(rss/channel/item)"/></span>
            </div>
            <ul class="posts">
              <xsl:for-each select="rss/channel/item[position() &lt;= 20]">
                <li class="post-item">
                  <a class="post" href="{link}">
                    <span class="post-top">
                      <span class="tag"><xsl:value-of select="category"/></span>
                      <span class="date js-date" data-rfc="{pubDate}"><xsl:value-of select="substring(pubDate, 6, 11)"/></span>
                    </span>
                    <h3 class="post-title"><xsl:value-of select="title"/></h3>
                    <p class="post-excerpt">
                      <xsl:value-of select="substring(normalize-space(description), 1, 110)"/>
                      <xsl:if test="string-length(normalize-space(description)) &gt; 110">…</xsl:if>
                    </p>
                  </a>
                </li>
              </xsl:for-each>
            </ul>
            <xsl:if test="count(rss/channel/item) = 0">
              <p class="empty">暂时还没有文章，稍后再来看看吧。</p>
            </xsl:if>
          </main>

          <footer class="foot">
            <span>深夜频段 · BY K</span>
            <a href="{rss/channel/link}">返回首页 →</a>
          </footer>
        </div>

        <script type="text/javascript"><![CDATA[
          (function () {
            var urlEl = document.getElementById('feedUrl');
            var btn = document.getElementById('copyBtn');
            var status = document.getElementById('copyStatus');
            var timer = null;
            if (!urlEl || !btn) return;
            var text = (urlEl.textContent || '').trim();

            function reset() {
              btn.textContent = '复制订阅链接';
              btn.classList.remove('copied');
              if (status) status.textContent = '';
            }
            function done(ok) {
              if (timer) clearTimeout(timer);
              if (ok) {
                btn.textContent = '已复制 ✓';
                btn.classList.add('copied');
                if (status) status.textContent = '订阅链接已复制到剪贴板';
              } else {
                btn.textContent = '请长按上方地址复制';
                if (status) status.textContent = '自动复制失败，请长按上方地址手动复制';
                try {
                  var range = document.createRange();
                  range.selectNodeContents(urlEl);
                  var sel = window.getSelection();
                  sel.removeAllRanges();
                  sel.addRange(range);
                } catch (e) {}
              }
              timer = setTimeout(reset, 2400);
            }
            function fallback() {
              try {
                var ta = document.createElement('textarea');
                ta.value = text;
                ta.setAttribute('readonly', '');
                ta.style.position = 'fixed';
                ta.style.top = '-9999px';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.focus();
                ta.select();
                ta.setSelectionRange(0, text.length);
                var ok = document.execCommand('copy');
                document.body.removeChild(ta);
                done(ok);
              } catch (e) {
                done(false);
              }
            }
            btn.addEventListener('click', function () {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
              } else {
                fallback();
              }
            });

            var nodes = document.querySelectorAll('.js-date');
            var nowY = new Date().getFullYear();
            for (var i = 0; i < nodes.length; i++) {
              var el = nodes[i];
              var d = new Date(el.getAttribute('data-rfc'));
              if (isNaN(d.getTime())) continue;
              var y = d.getFullYear();
              var label = (y !== nowY ? y + '年' : '') + (d.getMonth() + 1) + '月' + d.getDate() + '日';
              el.textContent = label;
            }
          })();
        ]]></script>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
