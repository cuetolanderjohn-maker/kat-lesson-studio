import os
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), "..")
ICON_SRC = os.path.join(ROOT, "public", "icons", "icon-512.png")
MASK_SRC = os.path.join(ROOT, "public", "icons", "icon-maskable-512.png")


def make_round_icon(src_img: Image.Image, size: int) -> Image.Image:
    resized = src_img.resize((size, size), Image.Resampling.LANCZOS).convert("RGBA")
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse([0, 0, size - 1, size - 1], fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(resized, (0, 0), mask)
    return out


def make_splash(width: int, height: int, icon_img: Image.Image) -> Image.Image:
    canvas = Image.new("RGBA", (width, height), (255, 253, 244, 255))
    icon_size = int(min(width, height) * 0.28)
    icon_resized = icon_img.resize((icon_size, icon_size), Image.Resampling.LANCZOS)
    x = (width - icon_size) // 2
    y = (height - icon_size) // 2
    canvas.paste(icon_resized, (x, y), icon_resized)
    return canvas.convert("RGB")


def main():
    base_icon = Image.open(ICON_SRC).convert("RGBA")
    mask_icon = Image.open(MASK_SRC).convert("RGBA")

    # 1. iOS AppIcon (1024x1024 opaque RGB)
    ios_icon_path = os.path.join(
        ROOT, "ios", "App", "App", "Assets.xcassets", "AppIcon.appiconset", "AppIcon-512@2x.png"
    )
    base_icon.resize((1024, 1024), Image.Resampling.LANCZOS).convert("RGB").save(
        ios_icon_path, format="PNG", optimize=True
    )
    print("Updated iOS AppIcon:", ios_icon_path)

    # 2. iOS Splash images
    ios_splash_dir = os.path.join(
        ROOT, "ios", "App", "App", "Assets.xcassets", "Splash.imageset"
    )
    ios_splash = make_splash(2732, 2732, base_icon)
    for name in ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]:
        ios_splash.save(os.path.join(ios_splash_dir, name), format="PNG", optimize=True)
    print("Updated iOS Splash images")

    # 3. Android mipmap icons
    android_res = os.path.join(ROOT, "android", "app", "src", "main", "res")
    mipmaps = {
        "mipmap-mdpi": (48, 108),
        "mipmap-hdpi": (72, 162),
        "mipmap-xhdpi": (96, 216),
        "mipmap-xxhdpi": (144, 324),
        "mipmap-xxxhdpi": (192, 432),
    }
    for folder, (launcher_px, fg_px) in mipmaps.items():
        target_dir = os.path.join(android_res, folder)
        base_icon.resize((launcher_px, launcher_px), Image.Resampling.LANCZOS).save(
            os.path.join(target_dir, "ic_launcher.png"), format="PNG", optimize=True
        )
        make_round_icon(base_icon, launcher_px).save(
            os.path.join(target_dir, "ic_launcher_round.png"), format="PNG", optimize=True
        )
        mask_icon.resize((fg_px, fg_px), Image.Resampling.LANCZOS).save(
            os.path.join(target_dir, "ic_launcher_foreground.png"), format="PNG", optimize=True
        )
    print("Updated Android mipmap icons")

    # 4. Android splash screens
    splashes = {
        "drawable/splash.png": (480, 320),
        "drawable-land-mdpi/splash.png": (480, 320),
        "drawable-land-hdpi/splash.png": (800, 480),
        "drawable-land-xhdpi/splash.png": (1280, 720),
        "drawable-land-xxhdpi/splash.png": (1600, 960),
        "drawable-land-xxxhdpi/splash.png": (1920, 1280),
        "drawable-port-mdpi/splash.png": (320, 480),
        "drawable-port-hdpi/splash.png": (480, 800),
        "drawable-port-xhdpi/splash.png": (720, 1280),
        "drawable-port-xxhdpi/splash.png": (960, 1600),
        "drawable-port-xxxhdpi/splash.png": (1280, 1920),
    }
    for rel, (w, h) in splashes.items():
        img = make_splash(w, h, base_icon)
        img.save(os.path.join(android_res, rel), format="PNG", optimize=True)
    print("Updated Android splash screens")


if __name__ == "__main__":
    main()
