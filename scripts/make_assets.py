"""Generate PWA icons and the Open Graph card with Pillow (no external assets)."""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS = os.path.join(ROOT, "public", "icons")
os.makedirs(ICONS, exist_ok=True)

INK = (13, 27, 36)
PAPER = (242, 239, 230)
ACCENT = (201, 242, 77)
MUTED = (102, 119, 127)

FONT_CANDIDATES = [
    "C:/Windows/Fonts/segoeuib.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "C:/Windows/Fonts/msyhbd.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
]
MONO_CANDIDATES = [
    "C:/Windows/Fonts/consolab.ttf",
    "C:/Windows/Fonts/consola.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",
    "/System/Library/Fonts/Supplemental/Courier New Bold.ttf",
]


def font(size, mono=False):
    for p in MONO_CANDIDATES if mono else FONT_CANDIDATES:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def draw_mark(d, x, y, s, bg=INK, fg=ACCENT, radius=None):
    """Brand mark: three lifted rows and an up arrow, drawn on a square."""
    r = int(s * 0.1) if radius is None else radius
    d.rounded_rectangle([x, y, x + s, y + s], radius=r, fill=bg)
    pad = s * 0.19
    bw = s - 2 * pad
    d.rectangle([x + pad, y + pad + bw * 0.04, x + pad + bw * 0.58, y + pad + bw * 0.22], fill=fg)
    d.rectangle([x + pad, y + pad + bw * 0.34, x + pad + bw * 0.44, y + pad + bw * 0.52], fill=fg)
    d.rectangle([x + pad, y + pad + bw * 0.64, x + pad + bw * 0.34, y + pad + bw * 0.82], fill=fg)
    ax = x + s * 0.76
    top = y + s * 0.28
    bottom = y + s * 0.78
    w = max(2, int(s * 0.055))
    d.line([(ax, bottom), (ax, top)], fill=fg, width=w)
    aw = s * 0.15
    d.line([(ax - aw, top + aw), (ax, top), (ax + aw, top + aw)], fill=fg, width=w, joint="curve")


def make_icon(size, path, maskable=False):
    scale = 4
    S = size * scale
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if maskable:
        d.rectangle([0, 0, S, S], fill=INK)
        inner = int(S * 0.56)
        off = (S - inner) // 2
        draw_mark(d, off, off, inner, bg=INK)
    else:
        draw_mark(d, 0, 0, S, radius=int(S * 0.22))
    img = img.resize((size, size), Image.LANCZOS)
    img.save(path, optimize=True)


def make_og(path):
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    # grid paper
    for gx in range(0, W, 36):
        d.line([(gx, 0), (gx, H)], fill=(232, 228, 216), width=1)
    for gy in range(0, H, 36):
        d.line([(0, gy), (W, gy)], fill=(232, 228, 216), width=1)

    d.rectangle([34, 34, W - 34, H - 34], outline=INK, width=3)
    draw_mark(d, 70, 66, 78)
    f_logo = font(34)
    d.text((164, 84), "BOMLift", font=f_logo, fill=INK)

    f_label = font(19, mono=True)
    d.text((70, 196), "PDF  →  CSV  ·  BILL OF MATERIALS", font=f_label, fill=MUTED)

    f_head = font(58)
    d.text((66, 232), "Turn spec-sheet PDFs", font=f_head, fill=INK)
    d.text((66, 304), "into clean BOM tables.", font=f_head, fill=INK)

    f_sub = font(22)
    d.text((70, 414), "Multi-page stitching · borderless tables · qty × price checks", font=f_sub, fill=(47, 68, 78))
    d.text((70, 448), "Export CSV, Excel or JSON in seconds.", font=f_sub, fill=(47, 68, 78))

    # accent sticker
    sticker = [("NO SIGNUP", 70, 508), ("10 PAGES FREE", 268, 508)]
    for label, sx, sy in sticker:
        f = font(19, mono=True)
        tw = d.textlength(label, font=f)
        d.rectangle([sx, sy, sx + tw + 30, sy + 42], fill=ACCENT, outline=INK, width=3)
        d.text((sx + 15, sy + 10), label, font=f, fill=(24, 34, 8))

    # mini extracted table on the right
    tx, ty, tw, th = 806, 196, 320, 250
    d.rectangle([tx, ty, tx + tw, ty + th], fill=(251, 249, 243), outline=INK, width=3)
    d.rectangle([tx, ty, tx + tw, ty + 40], fill=INK)
    f_th = font(15, mono=True)
    for i, h in enumerate(["PART NO.", "QTY", "TOTAL"]):
        d.text((tx + 18 + i * 100, ty + 12), h, font=f_th, fill=PAPER)
    rows = [("NB-CON-2401", "2", "3.70"), ("NB-IC-8820", "1", "3.15"), ("NB-CAP-1005", "120", "0.50"), ("NB-LED-3300", "4", "0.07")]
    f_td = font(17, mono=True)
    for ri, (a, b, c) in enumerate(rows):
        y = ty + 58 + ri * 46
        if ri % 2 == 1:
            d.rectangle([tx + 3, y - 12, tx + tw - 3, y + 30], fill=(246, 244, 236))
        d.text((tx + 18, y), a, font=f_td, fill=INK)
        d.text((tx + 178, y), b, font=f_td, fill=INK)
        d.text((tx + 248, y), c, font=f_td, fill=INK)
    d.rectangle([tx + 10, ty + th + 26, tx + 236, ty + th + 70], fill=ACCENT, outline=INK, width=3)
    d.text((tx + 22, ty + th + 35), "QTY x PRICE  OK", font=font(19, mono=True), fill=(24, 34, 8))

    img.save(path, optimize=True)


make_icon(192, os.path.join(ICONS, "icon-192.png"))
make_icon(512, os.path.join(ICONS, "icon-512.png"))
make_icon(512, os.path.join(ICONS, "icon-maskable-512.png"), maskable=True)
img = Image.open(os.path.join(ICONS, "icon-192.png")).convert("RGB")
img.save(os.path.join(ROOT, "app", "icon.png"))
make_og(os.path.join(ROOT, "public", "og.png"))
print("icons + og written")
