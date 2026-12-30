import io
from PIL import Image, ImageDraw, ImageFont, ImageOps

WATERMARK_TEXT = "VITALISMED  •  FOR REFERENCE ONLY  •  NOT VALID FOR PHARMACY"
MAX_WATERMARK_DIMENSION = 2400


def _load_font(size: int) -> ImageFont.ImageFont:
    """
    Load a TrueType font at the requested pixel size, falling back to Pillow's default font.

    @param size: Desired font size in pixels.
    @return: Loaded Pillow font object.
    """
    candidate_paths = [
        "/System/Library/Fonts/Helvetica.ttc",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    ]
    for path in candidate_paths:
        try:
            return ImageFont.truetype(path, size=size)
        except OSError:
            continue
    return ImageFont.load_default()


def apply_reference_watermark(image_bytes: bytes) -> bytes:
    """
    Apply a repeated diagonal non-valid-for-pharmacy watermark onto a prescription image.

    @param image_bytes: Raw uploaded image bytes.
    @return: PNG bytes of the watermarked image copy.
    """
    with Image.open(io.BytesIO(image_bytes)) as raw_image:
        base_image = ImageOps.exif_transpose(raw_image)
        if max(base_image.size) > MAX_WATERMARK_DIMENSION:
            base_image.thumbnail(
                (MAX_WATERMARK_DIMENSION, MAX_WATERMARK_DIMENSION),
                Image.Resampling.LANCZOS
            )
        base_image = base_image.convert("RGBA")
    width, height = base_image.size

    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    diagonal_size = int((width ** 2 + height ** 2) ** 0.5)
    tile_layer = Image.new("RGBA", (diagonal_size, diagonal_size), (0, 0, 0, 0))
    tile_draw = ImageDraw.Draw(tile_layer)

    font_size = max(18, min(42, width // 28))
    font = _load_font(font_size)
    bbox = tile_draw.textbbox((0, 0), WATERMARK_TEXT, font=font)
    text_width = max(1, bbox[2] - bbox[0])
    text_height = max(1, bbox[3] - bbox[1])

    step_x = text_width + max(80, width // 8)
    step_y = text_height + max(90, height // 7)

    for y in range(0, diagonal_size, step_y):
        x_offset = (y // step_y % 2) * (step_x // 2)
        for x in range(-text_width, diagonal_size, step_x):
            tile_draw.text(
                (x + x_offset, y),
                WATERMARK_TEXT,
                fill=(185, 28, 28, 78),
                font=font
            )

    rotated = tile_layer.rotate(32, resample=Image.Resampling.BICUBIC, expand=False)
    crop_x = (diagonal_size - width) // 2
    crop_y = (diagonal_size - height) // 2
    cropped = rotated.crop((crop_x, crop_y, crop_x + width, crop_y + height))
    overlay = Image.alpha_composite(overlay, cropped)

    watermarked = Image.alpha_composite(base_image, overlay).convert("RGB")
    output = io.BytesIO()
    watermarked.save(output, format="PNG", optimize=True)
    return output.getvalue()
