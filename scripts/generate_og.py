#!/usr/bin/env python3
"""Generate 1200x630 OG share cards (PNG) for 深夜频段 · BY K.

Outputs (repo root):
  og/default.png       首页默认分享图
  og/post-<id>.png     每篇已发布文章的分享图

Usage:
  python3 scripts/generate_og.py                 # 拉取线上 /api/posts 并重绘全部
  python3 scripts/generate_og.py --missing-only  # 只补缺失的文章图（新文发布后使用）
  python3 scripts/generate_og.py --posts-file posts.json --out /tmp/og
"""
import argparse
import json
import math
import os
import re
import sys
import urllib.request
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
    import numpy as np
except Exception as exc:  # pragma: no cover
    sys.exit(f"需要 Pillow 与 numpy：{exc}")

W, H = 1200, 630
SS = 2  # supersampling
REPO = Path(__file__).resolve().parent.parent
FONT_DIRS = [
    Path(os.environ.get("SHENYE_OG_FONT_DIR", "")) if os.environ.get("SHENYE_OG_FONT_DIR") else None,
    REPO / "scripts" / "fonts",
    Path("/workspace/assets/fonts"),
]
FONT_URLS = {
    "serif_bold": "https://raw.githubusercontent.com/notofonts/noto-cjk/main/Serif/SubsetOTF/SC/NotoSerifSC-Bold.otf",
    "serif_regular": "https://raw.githubusercontent.com/notofonts/noto-cjk/main/Serif/SubsetOTF/SC/NotoSerifSC-Regular.otf",
    "sans_medium": "https://raw.githubusercontent.com/notofonts/noto-cjk/main/Sans/SubsetOTF/SC/NotoSansSC-Medium.otf",
    "mono": "https://raw.githubusercontent.com/JetBrains/JetBrainsMono/master/fonts/ttf/JetBrainsMono-Regular.ttf",
}
FONT_NAMES = {
    "serif_bold": ["NotoSerifSC-Bold.otf", "NotoSerifCJKkr-Regular.ttf"],
    "serif_regular": ["NotoSerifSC-Regular.otf", "NotoSerifCJKkr-Regular.ttf"],
    "sans_medium": ["NotoSansSC-Medium.otf", "NotoSansCJKkr-Regular.ttf"],
    "mono": ["JetBrainsMono-Regular.ttf", "NotoSansMonoCJKkr-Regular.ttf", "LiberationMono-Regular.ttf"],
}
SYSTEM_FONT_DIRS = [
    Path("/usr/share/fonts/pickle-hwp"),
    Path("/usr/share/fonts/truetype/noto"),
    Path("/usr/share/fonts/truetype/liberation"),
    Path("/usr/share/fonts/truetype/wqy"),
]

GOLD = (200, 155, 94)
GOLD_SOFT = (214, 174, 116)
CREAM = (247, 244, 238)
MUTED = (157, 152, 142)
FAINT = (142, 137, 127)
BG = (17, 18, 20)


def resolve_fonts(download=True):
    paths = {}
    for key, names in FONT_NAMES.items():
        found = None
        for d in FONT_DIRS:
            if not d:
                continue
            for n in names:
                p = d / n
                if p.exists():
                    found = p
                    break
            if found:
                break
        if not found:
            for d in SYSTEM_FONT_DIRS:
                for n in names:
                    p = d / n
                    if p.exists():
                        found = p
                        break
                if found:
                    break
        if not found and download:
            target_dir = FONT_DIRS[2]
            target_dir.mkdir(parents=True, exist_ok=True)
            target = target_dir / names[0]
            try:
                print(f"下载字体 {names[0]} ...", file=sys.stderr)
                urllib.request.urlretrieve(FONT_URLS[key], target)
                found = target
            except Exception as exc:
                print(f"字体下载失败 {names[0]}: {exc}", file=sys.stderr)
        if not found:
            sys.exit(f"找不到可用字体：{names}（可放入 /workspace/assets/fonts）")
        paths[key] = str(found)
    return paths


class Canvas:
    def __init__(self, fonts):
        self.fonts = fonts
        self.cache = {}

    def font(self, key, size):
        k = (key, round(size * SS, 2))
        if k not in self.cache:
            self.cache[k] = ImageFont.truetype(self.fonts[key], round(size * SS))
        return self.cache[k]

    def mixed_font(self, mono_key, cjk_key, size):
        mono = self.font(mono_key, size)
        cjk = self.font(cjk_key, size)

        def pick(ch):
            return mono if ord(ch) < 0x2E80 else cjk

        return mono, cjk, pick


def is_wide(ch):
    return ord(ch) >= 0x2E80


def char_tokens(text):
    return re.findall(r"[A-Za-z0-9][A-Za-z0-9_\-./:@#%+']*|\s+|[^\sA-Za-z0-9]", text)


FORBIDDEN_START = "，。、；：！？）》」』”’…％·"


def wrap_text(text, font, max_width, max_lines):
    """Greedy wrap by measured pixel width; returns list of lines (max_lines, ellipsis)."""
    clean = re.sub(r"\s+", " ", str(text or "")).strip()
    if not clean:
        return []
    tokens = char_tokens(clean)
    lines = []
    line = ""

    def width(s):
        return font.getlength(s)

    for tok in tokens:
        if tok.isspace():
            if line and not line.endswith(" "):
                line += " "
            continue
        candidate = line + tok
        if width(candidate) <= max_width:
            line = candidate
            continue
        if tok in FORBIDDEN_START and line:
            # keep closing punctuation on the current line
            line = candidate.rstrip()
            continue
        if line.strip():
            lines.append(line.rstrip())
        line = "" if tok == " " else tok
        # If a single token is wider than max_width, break it character by character.
        if width(line) > max_width:
            piece = ""
            for ch in line:
                if width(piece + ch) > max_width and piece:
                    lines.append(piece)
                    piece = ch
                else:
                    piece += ch
            line = piece
    if line.strip():
        lines.append(line.rstrip())

    if max_lines and len(lines) > max_lines:
        kept = lines[:max_lines]
        last = kept[-1]
        while last and width(last + "…") > max_width:
            last = last[:-1]
        kept[-1] = last.rstrip("，。、；：,. ") + "…"
        lines = kept
    return lines


def draw_tracked(draw, x, y, text, font, fill, tracking=0.0, anchor="left"):
    """Draw text on a baseline with optional letter-spacing (1x px)."""
    if tracking == 0:
        draw.text((x * SS, y * SS), text, font=font, fill=fill, anchor={"left": "ls", "right": "rs", "center": "ms"}[anchor])
        return
    track = tracking * SS
    widths = [font.getlength(ch) for ch in text]
    total = sum(widths) + track * max(0, len(text) - 1)
    if anchor == "right":
        cur = x * SS - total
    elif anchor == "center":
        cur = x * SS - total / 2
    else:
        cur = x * SS
    for ch, wch in zip(text, widths):
        draw.text((cur, y * SS), ch, font=font, fill=fill, anchor="ls")
        cur += wch + track


def draw_mixed_tracked(draw, x, y, text, mono_font, cjk_font, fill, tracking=0.0, anchor="left"):
    fonts = [mono_font if ord(ch) < 0x2E80 else cjk_font for ch in text]
    if tracking == 0:
        widths = [f.getlength(ch) for f, ch in zip(fonts, text)]
        total = sum(widths)
        cur = x * SS - (total if anchor == "right" else total / 2 if anchor == "center" else 0)
        for ch, f, wch in zip(text, fonts, widths):
            draw.text((cur, y * SS), ch, font=f, fill=fill, anchor="ls")
            cur += wch
        return
    track = tracking * SS
    widths = [f.getlength(ch) for f, ch in zip(fonts, text)]
    total = sum(widths) + track * max(0, len(text) - 1)
    cur = x * SS - (total if anchor == "right" else total / 2 if anchor == "center" else 0)
    for ch, f, wch in zip(text, fonts, widths):
        draw.text((cur, y * SS), ch, font=f, fill=fill, anchor="ls")
        cur += wch + track


def background():
    """Obsidian base with warm gold radial glows + subtle vignette, built with numpy."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    base = np.zeros((H, W, 3), dtype=np.float32)
    base[..., 0], base[..., 1], base[..., 2] = BG

    def add_glow(cx, cy, radius, stops):
        dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / radius
        alpha = np.zeros_like(dist)
        for i in range(len(stops) - 1):
            p0, a0 = stops[i]
            p1, a1 = stops[i + 1]
            seg = (dist >= p0) & (dist <= p1)
            t = (dist - p0) / max(1e-6, p1 - p0)
            alpha[seg] = a0 + (a1 - a0) * t[seg]
        a = alpha[..., None]
        gold = np.array([200, 155, 94], dtype=np.float32)
        return base * (1 - a) + gold * a

    base = add_glow(W * 0.82, H * 0.08, 760, [(0.0, 0.22), (0.46, 0.055), (1.0, 0.0)])
    base = add_glow(W * 0.04, H * 1.04, 560, [(0.0, 0.10), (1.0, 0.0)])

    # gentle vignette
    nx = (xx - W / 2) / (W / 2)
    ny = (yy - H / 2) / (H / 2)
    vig = np.clip((nx**2 + ny**2) * 0.5, 0, 1)[..., None] * 0.28
    base = base * (1 - vig)
    arr = np.clip(base, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, "RGB").resize((W * SS, H * SS), Image.LANCZOS)


def gold_fade_line(img, x0, x1, y, width=1.0):
    """Horizontal line with gold gradient fading at both ends (blend onto RGB image)."""
    arr = np.array(img).astype(np.float32)
    xs0, xs1 = int(x0 * SS), int(x1 * SS)
    lineno = int(round(y * SS))
    th = max(1, int(round(width * SS)))
    seg = np.linspace(0, 1, xs1 - xs0, dtype=np.float32)
    alpha = (0.10 + 0.75 * np.sin(np.pi * seg) ** 2)[:, None]
    gold = np.array(GOLD, dtype=np.float32)
    band = arr[lineno : lineno + th, xs0:xs1]
    arr[lineno : lineno + th, xs0:xs1] = band * (1 - alpha) + gold * alpha
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")


def render_card(cv, post=None):
    fonts = cv.fonts
    overlay = background()
    d = ImageDraw.Draw(overlay, "RGBA")

    p = post
    is_post = bool(p)
    tag = (p.get("tag") or "随笔") if is_post else "FM 00.4"
    serial = f"NO.{int(p['id']):02d}" if is_post else "VOL.01"
    date = str(p.get("date") or "") if is_post else "FM 00.4 · LATE NIGHT EDITION"
    read = str(p.get("read") or p.get("read_time") or "") if is_post else ""
    date_line = f"{date} · {read}".strip(" ·") if is_post else date
    footer_left = f"shenye.indevs.in/post/{int(p['id'])}" if is_post else "shenye.indevs.in"

    # Outer frame + corner brackets
    gold_50 = (*GOLD, 128)
    d.rectangle([40 * SS, 40 * SS, 1160 * SS, 590 * SS], outline=gold_50, width=max(1, round(1.5 * SS)))
    for pts in (
        [(58, 80), (58, 58), (80, 58)],
        [(1120, 58), (1142, 58), (1142, 80)],
        [(58, 550), (58, 572), (80, 572)],
        [(1120, 572), (1142, 572), (1142, 550)],
    ):
        d.line([(x * SS, y * SS) for x, y in pts], fill=GOLD, width=max(1, round(2 * SS)))

    # K monogram
    d.rectangle([84 * SS, 80 * SS, 142 * SS, 138 * SS], fill=(12, 13, 16, 255), outline=(*GOLD, 140), width=max(1, round(1.2 * SS)))
    kfont = cv.font("serif_bold", 40)
    d.text((113 * SS, 123 * SS), "K", font=kfont, fill=CREAM, anchor="ms")
    d.line([(99 * SS, 127 * SS), (128 * SS, 92 * SS)], fill=GOLD, width=max(1, round(1.6 * SS)))

    # Brand
    draw_tracked(d, 162, 103, "深夜频段 · BY K", cv.font("serif_bold", 22), CREAM, tracking=5)
    draw_tracked(d, 162, 127, "FM 00.4 · LATE NIGHT EDITION", cv.font("mono", 11), GOLD, tracking=4)

    # Top right meta
    draw_tracked(d, 1116, 101, serial, cv.font("mono", 12), GOLD, tracking=4, anchor="right")
    draw_mixed_tracked(d, 1116, 125, date_line, cv.font("mono", 12), cv.font("sans_medium", 12), FAINT, tracking=2.5, anchor="right")

    # Hairline
    d.line([(84 * SS, 158 * SS), (1116 * SS, 158 * SS)], fill=(*CREAM, 36), width=max(1, SS))

    # Category pill
    if is_post:
        pill_font = cv.font("sans_medium", 15)
        pill_text = tag
        pill_w = max(76, round(sum(pill_font.getlength(c) for c in pill_text) / SS + 1.5 * (len(pill_text) - 1) + 42))
        pill_x, pill_y, pill_h = 84, 186, 34
        d.rectangle(
            [pill_x * SS, pill_y * SS, (pill_x + pill_w) * SS, (pill_y + pill_h) * SS],
            fill=(*GOLD, 26),
            outline=(*GOLD, 140),
            width=max(1, SS),
        )
        draw_tracked(d, pill_x + pill_w / 2, pill_y + 22, pill_text, pill_font, GOLD_SOFT, tracking=1.5, anchor="center")
        meta_next = f"{date} · {read}".strip(" ·")
        draw_mixed_tracked(d, pill_x + pill_w + 20, pill_y + 22, meta_next, cv.font("mono", 13), cv.font("sans_medium", 13), MUTED, tracking=1.5)
    else:
        pill_font_m = cv.font("mono", 14)
        pill_text = "FM 00.4"
        pill_w = max(76, round(sum(pill_font_m.getlength(c) for c in pill_text) / SS + 2.0 * (len(pill_text) - 1) + 42))
        pill_x, pill_y, pill_h = 84, 186, 34
        d.rectangle(
            [pill_x * SS, pill_y * SS, (pill_x + pill_w) * SS, (pill_y + pill_h) * SS],
            fill=(*GOLD, 26),
            outline=(*GOLD, 140),
            width=max(1, SS),
        )
        draw_tracked(d, pill_x + pill_w / 2, pill_y + 22, pill_text, cv.font("mono", 14), GOLD_SOFT, tracking=2.0, anchor="center")
        draw_tracked(d, pill_x + pill_w + 20, pill_y + 22, "技术 / 音乐 / 随笔", cv.font("sans_medium", 15), MUTED, tracking=2.5)

    # Pull quote block geometry
    if is_post:
        quote_src = p.get("quote") or p.get("excerpt") or p.get("title") or ""
    else:
        quote_src = "写点代码、音乐，和深夜里值得留下的片段。"
    quote_font = cv.font("serif_regular", 25)
    quote_lines = wrap_text(f"“{quote_src}”", quote_font, 988 * SS, 2)
    quote_line_h = 36
    quote_last_y = 506
    quote_first_y = quote_last_y - (len(quote_lines) - 1) * quote_line_h
    quote_top = quote_first_y - 24
    quote_bottom = quote_last_y + 10

    # Title (anchored under the pill; never overlaps it)
    if is_post:
        title = str(p.get("title") or "").strip()
        band_top = 238
        band_bottom = quote_top - 14
        chosen = None
        fallback = None
        for size in (78, 68, 58, 50, 44, 40, 36):
            f = cv.font("serif_bold", size)
            lines = wrap_text(title, f, 996 * SS, None)
            lh = round(size * 1.28)
            block_h = (len(lines) - 1) * lh + size * 1.04
            if len(lines) <= 3 and block_h <= band_bottom - band_top:
                if fallback is None:
                    fallback = (size, lines, f)
                last_w = f.getlength(lines[-1]) if lines else 0
                # Avoid a lonely 1-2 character orphan on the last line when a smaller size fits cleanly.
                if len(lines) == 1 or last_w >= 0.3 * 996 * SS:
                    chosen = (size, lines, f)
                    break
        if chosen is None:
            chosen = fallback
        if chosen is None:
            chosen = (36, wrap_text(title, cv.font("serif_bold", 36), 996 * SS, 3), cv.font("serif_bold", 36))
        title_size, title_lines, title_font = chosen
        lh = round(title_size * 1.28)
        first_baseline = band_top + title_size * 0.88
        for i, line in enumerate(title_lines):
            d.text((84 * SS, (first_baseline + i * lh) * SS), line, font=title_font, fill=CREAM, anchor="ls")
    else:
        # Default share card: big wordmark + bilingual subtitle
        d.text((84 * SS, 322 * SS), "深夜频段", font=cv.font("serif_bold", 96), fill=CREAM, anchor="ls")
        draw_tracked(d, 88, 380, "BY K · 技术 / 音乐 / 随笔", cv.font("sans_medium", 26), GOLD_SOFT, tracking=4)

    # Quote bar + lines
    d.rectangle([84 * SS, quote_top * SS, 86 * SS, quote_bottom * SS], fill=(*GOLD, 217))
    for i, line in enumerate(quote_lines):
        d.text((108 * SS, (quote_first_y + i * quote_line_h) * SS), line, font=quote_font, fill=GOLD_SOFT, anchor="ls")

    # Footer
    overlay = gold_fade_line(overlay, 84, 1116, 536, 1.0)
    d = ImageDraw.Draw(overlay, "RGBA")
    draw_tracked(d, 84, 566, footer_left, cv.font("mono", 15), GOLD, tracking=2.5)
    draw_tracked(d, 1116, 566, "深夜频段 · BY K", cv.font("sans_medium", 12), FAINT, tracking=2.5, anchor="right")

    return overlay.convert("RGB").resize((W, H), Image.LANCZOS)


def fetch_posts(api):
    req = urllib.request.Request(api, headers={"User-Agent": "shenye-og/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.loads(r.read().decode("utf-8"))
    posts = data.get("posts", data) if isinstance(data, dict) else data
    return [p for p in posts if isinstance(p, dict) and p.get("id")]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--api", default="https://shenye.indevs.in/api/posts", help="posts API URL")
    ap.add_argument("--posts-file", help="local JSON file (API shape or list) instead of API")
    ap.add_argument("--out", default=str(REPO / "og"), help="output directory (default: repo og/)")
    ap.add_argument("--missing-only", action="store_true", help="skip posts whose PNG already exists")
    ap.add_argument("--id", type=int, action="append", dest="ids", help="only render these post ids")
    ap.add_argument("--no-default", action="store_true", help="skip og/default.png")
    args = ap.parse_args()

    if args.posts_file:
        data = json.loads(Path(args.posts_file).read_text(encoding="utf-8"))
        posts = data.get("posts", data) if isinstance(data, dict) else data
    else:
        posts = fetch_posts(args.api)

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    cv = Canvas(resolve_fonts())

    made = []
    if not args.no_default and not args.ids:
        target = out / "default.png"
        if not (args.missing_only and target.exists()):
            render_card(cv, None).save(target, "PNG", optimize=True)
            made.append(str(target))

    for p in sorted(posts, key=lambda x: int(x["id"])):
        pid = int(p["id"])
        if args.ids and pid not in args.ids:
            continue
        target = out / f"post-{pid}.png"
        if args.missing_only and target.exists():
            continue
        render_card(cv, p).save(target, "PNG", optimize=True)
        made.append(str(target))

    print(f"生成 {len(made)} 张 OG 图：")
    for m in made:
        print(f"  {m}")


if __name__ == "__main__":
    main()
