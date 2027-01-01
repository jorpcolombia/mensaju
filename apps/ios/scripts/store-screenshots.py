"""Makes the App Store pictures in app-store/screenshots from the real iPhone screens the iOS workflow leaves.

    gh run download <run> -n ios-screenshots -D <folder>
    python apps/ios/scripts/store-screenshots.py <folder>

Needs Pillow. Checks the sizes, and that no file has transparency, which Apple refuses.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

IOS = Path(__file__).resolve().parents[1]
FONT = IOS.parents[1] / "apps/web/app/fonts/Gabarito.woff2"
OUT = IOS / "app-store/screenshots"
GROUND, WHITE, MANGO, EDGE = "#0d3b3c", "#ffffff", "#ffb627", "#071f20"
# Name of the folder: size in pixels (portrait), as App Store Connect asks.
SIZES = {"6.9": (1320, 2868), "6.3": (1206, 2622)}
# The picture each UI test leaves (MensajuUITests), and what is said above it. The tests run in Spanish.
SHOTS = {
    "es-MX": [
        ("03-bandeja", "Tus organizaciones,\nen un solo lugar"),
        ("04-conversacion", "Conversa\ncomo quieras"),
        ("09-solicitudes", "Tú decides quién\npuede escribirte"),
        ("06-acciones", "Responde, reacciona\ny edita"),
        ("08-bandeja-oscura", "También\nen modo oscuro"),
        ("01-entrar", "Entra con\ntu teléfono"),
    ]
}


def captures(folder: Path) -> dict[str, Path]:
    """The exported attachments by the name the test gave them (`xcresulttool` adds `_0_<uuid>.png`)."""
    found = {}
    for manifest in folder.rglob("manifest.json"):
        for test in json.loads(manifest.read_text(encoding="utf-8")):
            for item in test["attachments"]:
                name = item.get("suggestedHumanReadableName", "").split("_")[0].removesuffix(".png")
                found[name] = manifest.parent / item["exportedFileName"]
    return found


def rounded(size: tuple[int, int], radius: int) -> Image.Image:
    """An antialiased mask: drawn four times larger and reduced."""
    mask = Image.new("L", (size[0] * 4, size[1] * 4))
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size[0] * 4 - 1, size[1] * 4 - 1), radius * 4, fill=255)
    return mask.resize(size, Image.LANCZOS)


def compose(screen: Image.Image, caption: str, size: tuple[int, int]) -> Image.Image:
    width, height = size
    picture = Image.new("RGB", size, GROUND)
    draw = ImageDraw.Draw(picture)
    font = ImageFont.truetype(str(FONT), round(width * 0.098))
    font.set_variation_by_axes([700])
    draw.multiline_text((width / 2, height * 0.115), caption, font=font, fill=WHITE, anchor="mm", align="center", spacing=width * 0.012)
    draw.rounded_rectangle((width * 0.46, height * 0.192, width * 0.54, height * 0.1955), height * 0.002, fill=MANGO)

    top, edge = round(height * 0.222), round(width * 0.014)
    inner_height = height - top - edge * 2 - round(height * 0.028)
    inner_width = round(screen.width * inner_height / screen.height)
    left, radius = (width - inner_width) // 2, round(inner_width * 0.125)
    outer = (inner_width + edge * 2, inner_height + edge * 2)
    picture.paste(Image.new("RGB", outer, EDGE), (left - edge, top), rounded(outer, radius + edge))
    shown = screen.convert("RGB").resize((inner_width, inner_height), Image.LANCZOS)
    picture.paste(shown, (left, top + edge), rounded(shown.size, radius))
    return picture


def main(folder: Path) -> None:
    found = captures(folder)
    missing = [name for shots in SHOTS.values() for name, _ in shots if name not in found]
    if missing:
        sys.exit(f"Missing pictures: {', '.join(missing)}. There are: {', '.join(sorted(found)) or 'none'}")
    for language, shots in SHOTS.items():
        for label, size in SIZES.items():
            target = OUT / language
            target.mkdir(parents=True, exist_ok=True)
            for number, (name, caption) in enumerate(shots, 1):
                file = target / f"iphone-{label}-{number:02d}-{name[3:]}.png"
                compose(Image.open(found[name]), caption, size).save(file, optimize=True)
                with Image.open(file) as saved:
                    assert saved.size == size and saved.mode == "RGB", file
                print(file.relative_to(IOS))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
