"""Render the BOMLift promo clip (GIF + optional MP4/WebM) from real screenshots.

Frames are composed with Pillow (no external media libraries). Screenshots must
exist in assets/screens/ — run `node scripts/shots.mjs` first against a running
server. Output:
    assets/promo.gif      (embedded in README)
    assets/promo.mp4      (if an ffmpeg binary is available)
"""
import os
import shutil
import subprocess
import glob
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCREENS = os.path.join(ROOT, "assets", "screens")
FRAMES_DIR = os.path.join(ROOT, "assets", "promo_frames")
ASSETS = os.path.join(ROOT, "assets")

W, H = 1280, 720
FPS = 8
GIF_W = 880
GIF_COLORS = 40
WIN_X, WIN_Y, WIN_W, CHROME = 180, 22, 920, 40
CONTENT_W = WIN_W
CONTENT_H = int(round(WIN_W * 900 / 1440))  # screenshots are 1440x900 CSS px
CSS_W, CSS_H = 1440, 900

INK = (13, 27, 36)
PAPER = (242, 239, 230)
CARD = (251, 249, 243)
ACCENT = (201, 242, 77)
ACCENT_INK = (24, 34, 8)
MUTED = (102, 119, 127)
WHITE = (255, 255, 255)
WARN_BG = (255, 230, 210)
LINE = (207, 201, 186)
NAVY = (15, 42, 61)

FONT_BOLD = [
    "C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/msyhbd.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]
FONT_REG = [
    "C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]
FONT_MONO = [
    "C:/Windows/Fonts/consolab.ttf", "C:/Windows/Fonts/consola.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",
]


def _font(cands, size):
    for p in cands:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def bold(size): return _font(FONT_BOLD, size)
def reg(size): return _font(FONT_REG, size)
def mono(size): return _font(FONT_MONO, size)


# --------------------------------------------------------------------------- helpers
def ease_out(p):
    p = max(0.0, min(1.0, p))
    return 1 - (1 - p) ** 3


def ease_in_out(p):
    p = max(0.0, min(1.0, p))
    return 3 * p * p - 2 * p * p * p


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def paper_bg():
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    for x in range(0, W, 36):
        d.line([(x, 0), (x, H)], fill=(232, 228, 216), width=1)
    for y in range(0, H, 36):
        d.line([(0, y), (W, y)], fill=(232, 228, 216), width=1)
    return img


BG_PAPER = paper_bg()


def draw_mark(d, x, y, s, bg=INK, fg=ACCENT, radius=None):
    r = int(s * 0.1) if radius is None else radius
    d.rounded_rectangle([x, y, x + s, y + s], radius=r, fill=bg)
    pad = s * 0.19
    bw = s - 2 * pad
    d.rectangle([x + pad, y + pad + bw * 0.04, x + pad + bw * 0.58, y + pad + bw * 0.22], fill=fg)
    d.rectangle([x + pad, y + pad + bw * 0.34, x + pad + bw * 0.44, y + pad + bw * 0.52], fill=fg)
    d.rectangle([x + pad, y + pad + bw * 0.64, x + pad + bw * 0.34, y + pad + bw * 0.82], fill=fg)
    ax = x + s * 0.76
    top, bottom = y + s * 0.28, y + s * 0.78
    w = max(2, int(s * 0.055))
    d.line([(ax, bottom), (ax, top)], fill=fg, width=w)
    aw = s * 0.15
    d.line([(ax - aw, top + aw), (ax, top), (ax + aw, top + aw)], fill=fg, width=w, joint="curve")


def chip(d, x, y, text, *, fg=INK, bg=CARD, border=INK, size=14, pad_x=12, pad_y=7, shadow=False, font="mono"):
    f = mono(size) if font == "mono" else (bold(size) if font == "bold" else reg(size))
    tw = d.textlength(text, font=f)
    w = int(tw + pad_x * 2)
    h = int(size * 1.25 + pad_y * 2)
    if shadow:
        d.rectangle([x + 4, y + 4, x + w + 4, y + h + 4], fill=INK)
    d.rectangle([x, y, x + w, y + h], fill=bg, outline=border, width=2)
    d.text((x + pad_x, y + pad_y - 1), text, font=f, fill=fg)
    return w, h


def load_shot(name):
    return Image.open(os.path.join(SCREENS, name)).convert("RGB")


SHOTS = {
    "landing": load_shot("landing-hero.png"),
    "result_nx": load_shot("app-result-nx.png"),
    "result_fx": load_shot("app-result-fx.png"),
    "idle": load_shot("app-idle.png"),
    "scanned": load_shot("app-scanned.png"),
}


def css_to_frame(cx, cy):
    """Map a CSS pixel coordinate of a 1440x900 screenshot to frame coordinates."""
    return (WIN_X + cx * (CONTENT_W / CSS_W), WIN_Y + CHROME + cy * (CONTENT_H / CSS_H))


def color_bands(shot, target, tol=10, min_run=4, x_frac=0.62):
    """Find horizontal bands (y0, y1, x0, x1) whose pixels match a fill colour (left part only)."""
    small = shot.resize((shot.width // 4, shot.height // 4), Image.NEAREST)
    w, h = small.size
    w = int(w * x_frac)
    px = small.load()
    rows = []
    for y in range(h):
        cnt = 0
        first = last = None
        for x in range(w):
            r, g, b = px[x, y]
            if abs(r - target[0]) <= tol and abs(g - target[1]) <= tol and abs(b - target[2]) <= tol:
                cnt += 1
                if first is None:
                    first = x
                last = x
        rows.append((cnt, first, last))
    bands = []
    start = None
    for y, (cnt, first, last) in enumerate(rows):
        if cnt >= min_run:
            if start is None:
                start = y
                xs = [first, last]
            else:
                xs[0] = min(xs[0], first); xs[1] = max(xs[1], last)
        elif start is not None:
            bands.append((start * 4, y * 4, xs[0] * 4, xs[1] * 4))
            start = None
    if start is not None:
        bands.append((start * 4, h * 4, xs[0] * 4, xs[1] * 4))
    return bands


NX_BANDS = color_bands(SHOTS["result_nx"], WARN_BG)
FX_BANDS = color_bands(SHOTS["result_fx"], WARN_BG)


def draw_window(canvas, shot, zoom=1.0, focus=(0.5, 0.5)):
    d = ImageDraw.Draw(canvas)
    total_h = CHROME + CONTENT_H
    # hard offset shadow
    d.rectangle([WIN_X + 10, WIN_Y + 12, WIN_X + WIN_W + 10, WIN_Y + total_h + 12], fill=(214, 209, 195))
    # chrome bar
    d.rectangle([WIN_X, WIN_Y, WIN_X + WIN_W, WIN_Y + CHROME], fill=INK)
    for i, col in enumerate([ACCENT, (120, 140, 150), (70, 92, 104)]):
        cxp = WIN_X + 20 + i * 20
        d.ellipse([cxp, WIN_Y + 14, cxp + 12, WIN_Y + 26], fill=col)
    d.rectangle([WIN_X + 96, WIN_Y + 8, WIN_X + WIN_W - 20, WIN_Y + 32], fill=(24, 44, 58))
    d.text((WIN_X + 108, WIN_Y + 12), "bomlift.app/app  —  PDF in. BOM out.", font=mono(13), fill=(196, 212, 219))

    # cropped screenshot
    sw, sh = shot.size
    cw, ch = sw / zoom, sh / zoom
    fx = clamp(sw * focus[0] - cw / 2, 0, sw - cw)
    fy = clamp(sh * focus[1] - ch / 2, 0, sh - ch)
    content = shot.crop((int(fx), int(fy), int(fx + cw), int(fy + ch))).resize((CONTENT_W, CONTENT_H), Image.LANCZOS)
    canvas.paste(content, (WIN_X, WIN_Y + CHROME))
    # border
    d.rectangle([WIN_X, WIN_Y, WIN_X + WIN_W, WIN_Y + total_h], outline=INK, width=3)


def callout(d, box_xy, anchor_css, lines, *, accent=False, p=1.0, width=None):
    """Margin note: a compact card with a leader line to an anchor in the screenshot."""
    if p <= 0:
        return
    ax, ay = css_to_frame(*anchor_css)
    bx, by = box_xy
    f_title = mono(13)
    f_sub = reg(13)
    tw = max(d.textlength(l, font=f_title if i == 0 else f_sub) for i, l in enumerate(lines))
    w = int(width or max(140, tw + 24))
    h = 14 + len(lines) * 19 + 8
    # leader from the card edge nearest to the anchor
    ex = bx + w if ax > bx + w else (bx if ax < bx else ax)
    ey = by + h / 2
    d.line([(ex, ey), (ax, ay)], fill=INK, width=3)
    d.ellipse([ax - 7, ay - 7, ax + 7, ay + 7], fill=ACCENT, outline=INK, width=3)
    d.rectangle([bx + 4, by + 4, bx + w + 4, by + h + 4], fill=INK)
    d.rectangle([bx, by, bx + w, by + h], fill=ACCENT if accent else INK, outline=INK, width=2)
    fg = ACCENT_INK if accent else PAPER
    for i, l in enumerate(lines):
        d.text((bx + 12, by + 8 + i * 19), l, font=f_title if i == 0 else f_sub, fill=fg)


def caption(d, index, text, p=1.0):
    """Lower-third narration line under the window."""
    if p <= 0:
        return
    y = 664
    d.text((WIN_X, y + 4), f"{index:02d}", font=mono(15), fill=MUTED)
    d.rectangle([WIN_X + 34, y + 2, WIN_X + 36, y + 24], fill=LINE)
    d.text((WIN_X + 50, y - 4), text, font=bold(25), fill=INK)


def bottom_bar(d, text, p):
    """Small progress hint at the bottom-centre of the frame."""
    f = mono(13)
    tw = d.textlength(text, font=f)
    x = (W - tw) / 2
    y = H - 30
    d.rectangle([x - 12, y - 6, x + tw + 12, y + 22], fill=PAPER)
    d.text((x, y), text, font=f, fill=MUTED)


def fade_in(img, alpha):
    if alpha >= 1:
        return img
    white = Image.new("RGB", img.size, PAPER)
    return Image.blend(white, img, alpha)


# --------------------------------------------------------------------------- scenes
def scene_intro(p):
    img = BG_PAPER.copy()
    d = ImageDraw.Draw(img)
    # sticker
    chip(d, 76, 70, "OPEN SOURCE  ·  MIT", size=14, bg=ACCENT, fg=ACCENT_INK, shadow=True)
    draw_mark(d, 76, 168, 112)
    d.text((212, 178), "BOMLift", font=bold(74), fill=INK)
    d.text((78, 326), "PDFs in.", font=bold(92), fill=INK)
    d.text((78, 428), "Clean BOM out.", font=bold(92), fill=INK)
    # accent strike under "Clean BOM out."
    tw = d.textlength("Clean BOM out.", font=bold(92))
    d.rectangle([78, 532, 78 + tw * 0.62, 544], fill=ACCENT)
    d.text((80, 590), "Spec-sheet PDFs → checked BOM tables → CSV · XLSX · JSON", font=mono(21), fill=MUTED)
    # right: paper table doodle
    x0, y0, rw, rh = 876, 208, 336, 320
    d.rectangle([x0 + 10, y0 + 12, x0 + rw + 10, y0 + rh + 12], fill=(214, 209, 195))
    d.rectangle([x0, y0, x0 + rw, y0 + rh], fill=WHITE, outline=INK, width=3)
    d.rectangle([x0, y0, x0 + rw, y0 + 42], fill=NAVY)
    d.text((x0 + 16, y0 + 12), "BILL OF MATERIALS", font=mono(15), fill=PAPER)
    rows = [("NB-CON-2401", "2", "3.70"), ("NB-CAP-1005", "120", "0.50"), ("NB-IC-8820", "1", "3.15"), ("NB-LED-3300", "4", "0.07"), ("NB-CRY-1600", "1", "0.21")]
    for i, (a, b, c) in enumerate(rows):
        yy = y0 + 62 + i * 48
        if i % 2:
            d.rectangle([x0 + 3, yy - 10, x0 + rw - 3, yy + 26], fill=(246, 244, 236))
        d.text((x0 + 16, yy), a, font=mono(16), fill=INK)
        d.text((x0 + 214, yy), b, font=mono(16), fill=INK)
        d.text((x0 + 274, yy), c, font=mono(16), fill=INK)
        d.line([(x0, yy + 36), (x0 + rw, yy + 36)], fill=LINE, width=1)
    chip(d, x0 + 150, y0 + rh - 52, "QTY x PRICE  OK", size=14, bg=ACCENT, fg=ACCENT_INK, shadow=True)
    chip(d, x0 - 36, y0 + rh - 18, "13 ITEMS", size=14, bg=CARD, shadow=True)
    return fade_in(img, ease_out(p * 3))


def scene_landing(p):
    img = BG_PAPER.copy()
    zoom = 1.06 - 0.06 * ease_in_out(p)
    draw_window(img, SHOTS["landing"], zoom=zoom, focus=(0.5, 0.42))
    d = ImageDraw.Draw(img)
    a = ease_out((p - 0.2) * 3)
    if a > 0:
        chip(d, 8, 150, "NO SIGNUP", size=13, bg=ACCENT, fg=ACCENT_INK, shadow=True)
        chip(d, 8, 196, "10 PAGES FREE", size=13, bg=CARD, shadow=True)
        chip(d, 1116, 150, "CSV · XLSX", size=13, bg=CARD, shadow=True)
        chip(d, 1116, 196, "JSON", size=13, bg=CARD, shadow=True)
    caption(d, 1, "Drop a supplier PDF. Get a checked BOM table.", p=(p - 0.1) * 3)
    return img


def scene_result_nx(p):
    img = BG_PAPER.copy()
    zoom = 1.08 - 0.08 * ease_in_out(p)
    draw_window(img, SHOTS["result_nx"], zoom=zoom, focus=(0.44, 0.5))
    d = ImageDraw.Draw(img)
    callout(d, (8, 120), (215, 392), ["2 PAGES -> 1 TABLE", "13 rows stitched", "repeated header dropped"], p=(p - 0.10) * 3)
    callout(d, (1088, 150), (1150, 300), ["CONFIDENCE 100%", "qty x price verified", "totals reconciled"], accent=True, p=(p - 0.34) * 3)
    caption(d, 2, "Read the flags, edit any cell, then export.", p=(p - 0.06) * 3)
    return img


def scene_result_fx(p):
    img = BG_PAPER.copy()
    zoom = 1.07 - 0.07 * ease_in_out(p)
    draw_window(img, SHOTS["result_fx"], zoom=zoom, focus=(0.44, 0.55))
    d = ImageDraw.Draw(img)
    if FX_BANDS:
        y0, y1, x0, x1 = FX_BANDS[0]
        pulse = abs((p * 3.0) % 1.0 - 0.5) * 2  # 0..1
        grow = 3 + int(pulse * 5)
        fx0, fy0 = css_to_frame(x0 / 1.5, y0 / 1.5)
        fx1, fy1 = css_to_frame(x1 / 1.5, y1 / 1.5)
        d.rectangle([fx0 - grow, fy0 - grow, fx1 + grow, fy1 + grow], outline=(180, 69, 15), width=4)
    callout(d, (8, 316), (165, 560), ["BROKEN LINE FLAGGED", "4 x 0,41 = 1,64", "the quote says 1,80"], accent=True, p=(p - 0.12) * 3)
    callout(d, (1088, 330), (1120, 618), ["EUR · RIGHT-ALIGNED", "0,85 parsed as 0.85", "duplicates listed"], p=(p - 0.38) * 3)
    caption(d, 3, "It checks the maths, not just the layout.", p=(p - 0.06) * 3)
    return img


def scene_features(p):
    img = BG_PAPER.copy()
    d = ImageDraw.Draw(img)
    chip(d, 76, 62, "BUILT FOR MESSY SUPPLIER PDFs", size=14, bg=CARD, shadow=True)
    d.text((74, 112), "Tidy tables are easy.", font=bold(58), fill=INK)
    d.text((74, 180), "Ugly ones are the job.", font=bold(58), fill=INK)
    items = [
        ("Ruled, borderless & right-aligned tables", "Columns rebuilt from character positions, left and right edges"),
        ("Multi-page BOMs stitched together", "Repeated headers dropped, each page subtotal reconciled"),
        ("Scans flagged, not faked", "No text layer means a clear warning, never invented rows"),
    ]
    y = 300
    for i, (title, sub) in enumerate(items):
        appear = ease_out((p - 0.06 - i * 0.14) * 5)
        if appear <= 0:
            continue
        x = 74 + (1 - appear) * 26
        d.rectangle([x + 6, y + 6, x + 62, y + 62], fill=INK)
        d.rectangle([x, y, x + 56, y + 56], fill=ACCENT, outline=INK, width=3)
        d.line([(x + 14, y + 30), (x + 25, y + 41), (x + 43, y + 18)], fill=INK, width=5)
        d.text((x + 84, y + 2), title, font=bold(30), fill=INK)
        d.text((x + 84, y + 42), sub, font=reg(19), fill=MUTED)
        y += 118
    # right side: scanned alert thumbnail
    th = SHOTS["scanned"].resize((360, 225), Image.LANCZOS)
    tx, ty = 842, 300
    d.rectangle([tx + 9, ty + 11, tx + 369, ty + 235], fill=(214, 209, 195))
    img.paste(th, (tx, ty))
    d.rectangle([tx, ty, tx + 360, ty + 225], outline=INK, width=3)
    chip(d, tx + 18, ty + 246, "SCANNED -> FLAGGED, NOT FAKED", size=14, bg=ACCENT, fg=ACCENT_INK, shadow=True)
    return img


def scene_outro(p):
    img = Image.new("RGB", (W, H), INK)
    d = ImageDraw.Draw(img)
    for x in range(0, W, 36):
        d.line([(x, 0), (x, H)], fill=(20, 38, 50), width=1)
    for y in range(0, H, 36):
        d.line([(0, y), (W, y)], fill=(20, 38, 50), width=1)
    draw_mark(d, 78, 84, 88)
    d.text((184, 96), "BOMLift", font=bold(58), fill=PAPER)
    d.text((76, 228), "PDFs in. Clean BOM out.", font=bold(76), fill=PAPER)
    d.text((80, 338), "Free while in beta: 10 pages a month, every check included.", font=reg(26), fill=(169, 188, 195))
    chip(d, 80, 420, "github.com/LiGWen/bomlift", size=26, bg=ACCENT, fg=ACCENT_INK, shadow=False, pad_x=18, pad_y=14, border=ACCENT)
    d.text((80, 520), "MIT licensed  ·  self-host with Docker or Node  ·  Stripe-ready", font=mono(19), fill=(150, 168, 176))
    # fake terminal
    tx, ty, tw, th = 820, 196, 380, 300
    d.rectangle([tx, ty, tx + tw, ty + th], fill=(16, 31, 42), outline=(74, 98, 110), width=2)
    lines = [("$ git clone https://github.com/LiGWen/bomlift.git", PAPER), ("$ npm install && npm run build", PAPER), ("$ npm start", PAPER), ("", PAPER),
             ("ready  http://localhost:3000", ACCENT), ("tests  7/7 passed", ACCENT), ("", PAPER), ("# 10 pages free · Pro $19/mo", (150, 168, 176))]
    for i, (ln, col) in enumerate(lines):
        d.text((tx + 20, ty + 22 + i * 31), ln, font=mono(15), fill=col)
    return fade_in(img, ease_out(p * 4))


SCENES = [
    ("intro", 0.9, scene_intro),
    ("landing", 2.4, scene_landing),
    ("result_nx", 3.5, scene_result_nx),
    ("result_fx", 3.4, scene_result_fx),
    ("features", 1.6, scene_features),
    ("outro", 1.8, scene_outro),
]
FADE = 0.28


def render_frame(t):
    starts = []
    acc = 0.0
    for name, dur, fn in SCENES:
        starts.append((acc, acc + dur, fn))
        acc += dur
    total = acc
    t = clamp(t, 0, total - 1e-6)
    for i, (s, e, fn) in enumerate(starts):
        if s <= t < e:
            cur = fn((t - s) / (e - s))
            if i > 0 and t - s < FADE:
                prev_fn = starts[i - 1][2]
                prev = prev_fn(1.0)
                return Image.blend(prev, cur, ease_in_out((t - s) / FADE))
            return cur
    return SCENES[-1][2](1.0)


def main():
    os.makedirs(FRAMES_DIR, exist_ok=True)
    for f in glob.glob(os.path.join(FRAMES_DIR, "*.png")):
        os.remove(f)
    total = sum(d for _, d, _ in SCENES)
    n = int(round(total * FPS))
    print(f"rendering {n} frames ({total:.1f}s @ {FPS}fps), fx bands={len(FX_BANDS)}")
    gif_frames = []
    for i in range(n):
        img = render_frame(i / FPS)
        img.save(os.path.join(FRAMES_DIR, f"f_{i:04d}.png"))
        small = img.resize((GIF_W, int(round(GIF_W * H / W))), Image.LANCZOS)
        gif_frames.append(small.quantize(colors=GIF_COLORS, method=Image.MEDIANCUT, dither=Image.NONE))

    gif_path = os.path.join(ASSETS, "promo.gif")
    gif_frames[0].save(gif_path, save_all=True, append_images=gif_frames[1:], duration=int(1000 / FPS), loop=0, optimize=True, disposal=2)
    print("gif", gif_path, f"{os.path.getsize(gif_path) / 1024:.0f} KB")

    # Optional MP4 for social posts: only possible with a full ffmpeg (libx264) on PATH.
    ff = shutil.which("ffmpeg")
    if ff:
        mp4 = os.path.join(ASSETS, "promo.mp4")
        cmd = [ff, "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(FRAMES_DIR, "f_%04d.png"),
               "-vf", "scale=1280:720:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-pix_fmt", "yuv420p",
               "-crf", "22", "-movflags", "+faststart", mp4]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(mp4):
            print("mp4", mp4, f"{os.path.getsize(mp4) / 1024:.0f} KB")
        else:
            print("ffmpeg found but could not encode mp4 (needs libx264):", (r.stderr or "").strip()[:160])
    else:
        print("no system ffmpeg with libx264 on PATH — GIF only (that is the one embedded in the README)")


if __name__ == "__main__":
    main()
