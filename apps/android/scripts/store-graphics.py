"""Makes the Google Play pictures in play-store/graphics from captures of the app (1080x1920, a 16:9 emulator screen).

    python apps/android/scripts/store-graphics.py <folder>

The folder holds the captures named in SHOTS, taken from a debug build against a made-up API
(apps/ios/scripts/mock-server.mjs). Their status bar and the "Dev" of a debug build's name are painted over.
Needs Pillow. Checks the sizes, and that no picture has transparency, which Google refuses.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
FONT = ROOT / "apps/web/app/fonts/Gabarito.woff2"
OUT = ROOT / "apps/android/play-store/graphics"
GROUND, WHITE, MANGO, EDGE = "#0d3b3c", "#ffffff", "#ffb627", "#071f20"
SIZE = (1080, 1920)
SHOTS = [
    ("bandeja", "Tus organizaciones,\nen un solo lugar"),
    ("chat", "Conversa\ncomo quieras"),
    ("solicitudes", "Tú decides quién\npuede escribirte"),
    ("directorio", "Encuentra cuentas\nverificadas"),
]
STATUS_BAR = 76


def font(size: int) -> ImageFont.FreeTypeFont:
    made = ImageFont.truetype(str(FONT), size)
    made.set_variation_by_axes([700])
    return made


def rounded(size: tuple[int, int], radius: int) -> Image.Image:
    mask = Image.new("L", (size[0] * 4, size[1] * 4))
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size[0] * 4 - 1, size[1] * 4 - 1), radius * 4, fill=255)
    return mask.resize(size, Image.LANCZOS)


def clean(name: str, screen: Image.Image) -> Image.Image:
    draw = ImageDraw.Draw(screen)
    draw.rectangle((0, 0, screen.width, STATUS_BAR), fill=screen.getpixel((8, STATUS_BAR + 8)))
    if name in ("bandeja", "solicitudes"):
        draw.rectangle((262, 120, 420, 200), fill=screen.getpixel((600, 160)))
    return screen


def compose(screen: Image.Image, caption: str) -> Image.Image:
    width, height = SIZE
    picture = Image.new("RGB", SIZE, GROUND)
    draw = ImageDraw.Draw(picture)
    draw.multiline_text((width / 2, 190), caption, font=font(96), fill=WHITE, anchor="mm", align="center", spacing=12)
    draw.rounded_rectangle((width / 2 - 45, 325, width / 2 + 45, 333), 4, fill=MANGO)
    edge, top = 14, 385
    inner = (round(screen.width * (height - top - edge * 2 - 50) / screen.height), height - top - edge * 2 - 50)
    outer = (inner[0] + edge * 2, inner[1] + edge * 2)
    left = (width - outer[0]) // 2
    picture.paste(Image.new("RGB", outer, EDGE), (left, top), rounded(outer, 54))
    picture.paste(screen.resize(inner, Image.LANCZOS), (left + edge, top + edge), rounded(inner, 42))
    return picture


def feature() -> Image.Image:
    picture = Image.new("RGB", (1024, 500), GROUND)
    logo = Image.open(ROOT / "brand/logo/mensaju-fondo-oscuro.png").convert("RGBA")
    logo = logo.crop(logo.getbbox())
    logo.thumbnail((560, 170), Image.LANCZOS)
    picture.paste(logo, ((1024 - logo.width) // 2, 130), logo)
    draw = ImageDraw.Draw(picture)
    draw.text((512, 360), "Sabes quién te escribe", font=font(50), fill=WHITE, anchor="mm")
    return picture


def main(folder: Path) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    made = {"feature-1024x500.png": feature()}
    icon = Image.open(ROOT / "brand/icono/icono-app-1024.png").convert("RGB").resize((512, 512), Image.LANCZOS)
    made["icon-512.png"] = icon
    for number, (name, caption) in enumerate(SHOTS, 1):
        screen = Image.open(folder / f"{name}.png").convert("RGB")
        assert screen.size == SIZE, name
        made[f"phone-{number:02d}-{name}.png"] = compose(clean(name, screen), caption)
    for name, picture in made.items():
        picture.save(OUT / name, optimize=True)
        with Image.open(OUT / name) as saved:
            assert saved.mode == "RGB", name
            print(name, saved.size, (OUT / name).stat().st_size // 1024, "KB")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
