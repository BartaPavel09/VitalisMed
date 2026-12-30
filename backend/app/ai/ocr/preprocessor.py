import io
import cv2
import numpy as np
from PIL import Image, ImageOps

MAX_OCR_IMAGE_DIMENSION = 2800


def decode_image_bytes(image_bytes: bytes) -> np.ndarray:
    """
    Decode raw uploaded image bytes into an EXIF-oriented, bounded BGR OpenCV image array.

    @param image_bytes: Raw image file bytes.
    @return: Decoded BGR numpy array.
    """
    try:
        with Image.open(io.BytesIO(image_bytes)) as pil_img:
            oriented = ImageOps.exif_transpose(pil_img).convert("RGB")
            if max(oriented.size) > MAX_OCR_IMAGE_DIMENSION:
                oriented.thumbnail(
                    (MAX_OCR_IMAGE_DIMENSION, MAX_OCR_IMAGE_DIMENSION),
                    Image.Resampling.LANCZOS
                )
            rgb_array = np.asarray(oriented)
            return cv2.cvtColor(rgb_array, cv2.COLOR_RGB2BGR)
    except Exception as exc:
        raise ValueError("Unable to decode uploaded image file") from exc


def _deskew_grayscale(gray: np.ndarray) -> np.ndarray:
    """
    Estimate slight page rotation from foreground pixels and deskew the grayscale image.

    @param gray: Grayscale image array.
    @return: Deskewed grayscale image array.
    """
    inverted = cv2.bitwise_not(gray)
    _, thresh = cv2.threshold(inverted, 0, 255, cv2.THRESH_BINARY | cv2.THRESH_OTSU)
    coords = np.column_stack(np.where(thresh > 0))
    if len(coords) < 50:
        return gray

    angle = cv2.minAreaRect(coords)[-1]
    if angle < -45:
        angle = -(90 + angle)
    else:
        angle = -angle

    if abs(angle) < 0.5 or abs(angle) > 15.0:
        return gray

    height, width = gray.shape[:2]
    center = (width // 2, height // 2)
    matrix = cv2.getRotationMatrix2D(center, angle, 1.0)
    return cv2.warpAffine(
        gray,
        matrix,
        (width, height),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_REPLICATE
    )


def preprocess_prescription_image(
    image_bytes: bytes,
    use_preprocessing: bool = True
) -> tuple[np.ndarray, np.ndarray]:
    """
    Prepare an uploaded prescription scan for OCR using optional OpenCV cleanup.

    @param image_bytes: Raw image file bytes.
    @param use_preprocessing: Whether to apply upscaling, CLAHE contrast enhancement, denoising, and thresholding.
    @return: Tuple of (binary_or_gray_image_for_tesseract, rgb_image_for_deep_ocr).
    """
    bgr = decode_image_bytes(image_bytes)
    if not use_preprocessing:
        gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        return gray, rgb

    height, width = bgr.shape[:2]
    if width < 1400:
        scale = 1400.0 / float(width)
        bgr = cv2.resize(bgr, (int(width * scale), int(height * scale)), interpolation=cv2.INTER_CUBIC)

    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    gray = _deskew_grayscale(gray)

    denoised = cv2.fastNlMeansDenoising(gray, None, h=10, templateWindowSize=7, searchWindowSize=21)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(denoised)

    binary = cv2.adaptiveThreshold(
        enhanced,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY,
        31,
        11
    )

    enhanced_rgb = cv2.cvtColor(enhanced, cv2.COLOR_GRAY2RGB)
    return binary, enhanced_rgb
