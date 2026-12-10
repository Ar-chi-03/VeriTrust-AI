
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUTPUT = Path("registry/protected_images")
OUTPUT.mkdir(parents=True, exist_ok=True)


def create_logo(filename, title, background, foreground):
    image = Image.new("RGB", (500, 300), background)
    draw = ImageDraw.Draw(image)

    try:
        font = ImageFont.truetype("arial.ttf", 48)
    except OSError:
        font = ImageFont.load_default()

    box = draw.textbbox((0, 0), title, font=font)
    text_width = box[2] - box[0]
    text_height = box[3] - box[1]

    x = (500 - text_width) // 2
    y = (300 - text_height) // 2

    draw.rounded_rectangle(
        (35, 35, 465, 265),
        radius=35,
        outline=foreground,
        width=8
    )

    draw.text((x, y), title, fill=foreground, font=font)
    image.save(OUTPUT / filename)


create_logo("nova_logo.png", "NOVA", "#E8F0FF", "#174EA6")
create_logo("orbit_logo.png", "ORBIT", "#FCE8E6", "#A61B1B")
create_logo("pixel_logo.png", "PIXEL", "#E6F4EA", "#137333")

print("Demo reference images created successfully.")
