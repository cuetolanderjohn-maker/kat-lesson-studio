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


def load_font(size):
    candidates = [
        "C:/Windows/Fonts/georgiab.ttf",
        "C:/Windows/Fonts/calibrib.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def render_icon(target_size: int, filename: str, maskable: bool = False):
    # Supersample 4x for anti-aliased curves
    S = target_size * 4
    # Warm buttercream gradient (#FFFDF4 -> #FEF6D8 -> #FDECB2)
    img = make_gradient(S, (255, 251, 236), (253, 236, 178))
    draw = ImageDraw.Draw(img, "RGBA")

    # Subtle golden ambient glow circle in top-right
    glow_r = int(S * 0.42)
    gx, gy = int(S * 0.78), int(S * 0.22)
    for step in range(28, 0, -1):
        alpha = int((1 - step / 28) * 38)
        rr = int(glow_r * (step / 28))
        draw.ellipse([gx - rr, gy - rr, gx + rr, gy + rr], fill=(244, 196, 78, alpha))

    # Blush blossom glow bottom-left
    bx, by = int(S * 0.22), int(S * 0.80)
    for step in range(24, 0, -1):
        alpha = int((1 - step / 24) * 45)
        rr = int(S * 0.34 * (step / 24))
        draw.ellipse([bx - rr, by - rr, bx + rr, by + rr], fill=(253, 212, 218, alpha))

    # Safe scale for maskable vs standard icon
    scale = 0.62 if maskable else 0.74
    cx, cy = S // 2, S // 2
    card_w = int(S * scale)
    card_h = int(S * scale)
    left = cx - card_w // 2
    top = cy - card_h // 2
    right = cx + card_w // 2
    bottom = cy + card_h // 2
    radius = int(card_w * 0.24)

    # Soft shadow under inner cream medallion
    shadow_offset = int(S * 0.018)
    draw.rounded_rectangle(
        [left, top + shadow_offset, right, bottom + shadow_offset],
        radius=radius,
        fill=(180, 130, 30, 38),
    )

    # Inner ivory card with warm honey rim
    draw.rounded_rectangle(
        [left, top, right, bottom],
        radius=radius,
        fill=(255, 253, 246, 255),
        outline=(244, 196, 78, 255),
        width=max(4, int(S * 0.022)),
    )

    # Bookmark / ribbon notch at top-right of the medallion
    rib_w = int(card_w * 0.14)
    rib_h = int(card_h * 0.22)
    rx1 = right - int(card_w * 0.22)
    rx2 = rx1 + rib_w
    ry1 = top + max(2, int(S * 0.01))
    ry2 = ry1 + rib_h
    draw.polygon(
        [
            (rx1, ry1),
            (rx2, ry1),
            (rx2, ry2),
            ((rx1 + rx2) // 2, ry2 - int(rib_w * 0.45)),
            (rx1, ry2),
        ],
        fill=(244, 196, 78, 255),
    )

    # Subtle open-book underline beneath K
    book_y = cy + int(card_h * 0.26)
    book_half = int(card_w * 0.26)
    stroke_w = max(3, int(S * 0.016))
    draw.arc(
        [cx - book_half, book_y - int(card_h * 0.08), cx, book_y + int(card_h * 0.08)],
        start=180,
        end=360,
        fill=(217, 155, 22, 220),
        width=stroke_w,
    )
    draw.arc(
        [cx, book_y - int(card_h * 0.08), cx + book_half, book_y + int(card_h * 0.08)],
        start=180,
        end=360,
        fill=(217, 155, 22, 220),
        width=stroke_w,
    )

    # Monogram "K" in warm espresso
    font_size = int(card_h * 0.56)
    font = load_font(font_size)
    bbox = draw.textbbox((0, 0), "K", font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    tx = cx - tw // 2 - bbox[0]
    ty = cy - th // 2 - bbox[1] - int(card_h * 0.05)
    draw.text((tx, ty), "K", font=font, fill=(46, 35, 24, 255))

    # Downsample cleanly with LANCZOS
    final = img.resize((target_size, target_size), Image.Resampling.LANCZOS)
    final.save(os.path.join(OUT_DIR, filename), format="PNG", optimize=True)
    print(f"Generated {filename} ({target_size}x{target_size})")


if __name__ == "__main__":
    render_icon(180, "apple-touch-icon.png", maskable=False)
    render_icon(192, "icon-192.png", maskable=False)
    render_icon(512, "icon-512.png", maskable=False)
    render_icon(512, "icon-maskable-512.png", maskable=True)
