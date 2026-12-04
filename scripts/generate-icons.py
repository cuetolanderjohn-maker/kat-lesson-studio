import math
import os
from PIL import Image, ImageDraw, ImageFont

OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "public", "icons")
os.makedirs(OUT_DIR, exist_ok=True)


def lerp(a, b, t):
    return int(a + (b - a) * t)


def make_gradient(size, top_rgb, bottom_rgb):
    img = Image.new("RGBA", (size, size))
    px = img.load()
    for y in range(size):
        t = y / max(1, size - 1)
        r = lerp(top_rgb[0], bottom_rgb[0], t)
        g = lerp(top_rgb[1], bottom_rgb[1], t)
        b = lerp(top_rgb[2], bottom_rgb[2], t)
        for x in range(size):
            px[x, y] = (r, g, b, 255)
    return img


def load_script_font(size):
    candidates = [
        "C:/Windows/Fonts/georgiaz.ttf",
        "C:/Windows/Fonts/segoescb.ttf",
        "C:/Windows/Fonts/georgiab.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def scalloped_points(cx, cy, r_mid, amp, lobes=16, steps=720):
    pts = []
    for i in range(steps):
        theta = (2.0 * math.pi * i) / steps
        wave = math.cos(lobes * theta) - 0.14 * math.cos(2 * lobes * theta)
        r = r_mid + amp * wave
        x = cx + r * math.cos(theta - math.pi / 2)
        y = cy + r * math.sin(theta - math.pi / 2)
        pts.append((x, y))
    return pts


def draw_closed_outline(draw, pts, color, width):
    closed = pts + [pts[0], pts[1]]
    draw.line(closed, fill=color, width=width, joint="curve")


def render_icon(
    target_size: int,
    filename: str,
    maskable: bool = False,
    transparent_bg: bool = False,
):
    # 4x supersampling for smooth anti-aliased edges
    S = target_size * 4
    if transparent_bg:
        img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    else:
        img = make_gradient(S, (255, 253, 244), (254, 246, 216))
    draw = ImageDraw.Draw(img, "RGBA")

    cx, cy = S // 2, S // 2
    # Android adaptive safe zone is 66/108 = 61% diameter (r_max <= 0.305).
    # Standard icons also get squircle-masked on iOS/Android (~82% diameter).
    scale = 0.255 if maskable else 0.355
    r_mid = S * scale
    amp = r_mid * 0.068

    # Soft golden drop shadow beneath the scalloped seal
    shadow_pts = scalloped_points(cx, cy + int(S * 0.012), r_mid, amp)
    draw.polygon(shadow_pts, fill=(196, 152, 52, 40))

    # Main pastel-yellow scalloped seal fill (#FDE8A4)
    outer_pts = scalloped_points(cx, cy, r_mid, amp)
    draw.polygon(outer_pts, fill=(253, 232, 164, 255))

    # Inner softer buttercream fill inside the outer rim
    inner_glow_pts = scalloped_points(cx, cy, r_mid * 0.94, amp * 0.94)
    draw.polygon(inner_glow_pts, fill=(254, 243, 196, 255))

    # Double fine espresso outlines (#2E2318)
    line_w = max(2, int(S * (0.0068 if maskable else 0.0078)))
    line_outer = scalloped_points(cx, cy, r_mid * 0.925, amp * 0.925)
    line_inner = scalloped_points(cx, cy, r_mid * 0.875, amp * 0.875)
    draw_closed_outline(draw, line_outer, (46, 35, 24, 255), line_w)
    draw_closed_outline(draw, line_inner, (46, 35, 24, 255), line_w)

    # Render tilted "Kat's / Studio" text
    txt_layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    txt_draw = ImageDraw.Draw(txt_layer, "RGBA")
    font_size = int(r_mid * 0.34)
    font = load_script_font(font_size)

    line1 = "Kat's"
    line2 = "Studio"
    b1 = txt_draw.textbbox((0, 0), line1, font=font)
    b2 = txt_draw.textbbox((0, 0), line2, font=font)
    w1, h1 = b1[2] - b1[0], b1[3] - b1[1]
    w2, h2 = b2[2] - b2[0], b2[3] - b2[1]
    gap = int(font_size * 0.24)
    total_h = h1 + gap + h2

    y1 = cy - total_h // 2 - b1[1]
    y2 = y1 + b1[1] + h1 + gap - b2[1]
    x1 = cx - w1 // 2 - b1[0]
    x2 = cx - w2 // 2 - b2[0]

    txt_draw.text((x1, y1), line1, font=font, fill=(46, 35, 24, 255))
    txt_draw.text((x2, y2), line2, font=font, fill=(46, 35, 24, 255))

    rotated_txt = txt_layer.rotate(8.5, resample=Image.Resampling.BICUBIC, center=(cx, cy))
    img = Image.alpha_composite(img, rotated_txt)

    final = img.resize((target_size, target_size), Image.Resampling.LANCZOS)
    final.save(os.path.join(OUT_DIR, filename), format="PNG", optimize=True)
    print(f"Generated {filename} ({target_size}x{target_size})")


if __name__ == "__main__":
    render_icon(180, "apple-touch-icon.png", maskable=False, transparent_bg=False)
    render_icon(192, "icon-192.png", maskable=False, transparent_bg=False)
    render_icon(512, "icon-512.png", maskable=False, transparent_bg=False)
    render_icon(512, "icon-maskable-512.png", maskable=True, transparent_bg=False)
    render_icon(512, "android-foreground-512.png", maskable=True, transparent_bg=True)
