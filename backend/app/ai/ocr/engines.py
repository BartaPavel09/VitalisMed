import logging
import threading
import time
from typing import Any
from app.ai.ocr.preprocessor import preprocess_prescription_image
from app.ai.ocr.text_cleaner import clean_ocr_text
from app.ai.ocr.dosage_parser import parse_prescription_text

logger = logging.getLogger(__name__)

SUPPORTED_ENGINES = ("tesseract", "easyocr", "paddleocr")

_easyocr_lock = threading.Lock()
_easyocr_infer_lock = threading.Lock()
_easyocr_reader: Any = None

_paddleocr_lock = threading.Lock()
_paddleocr_infer_lock = threading.Lock()
_paddleocr_reader: Any = None


def _get_easyocr_reader() -> Any:
    """
    Lazily initialize and cache the EasyOCR English reader instance with CUDA/MPS support and CPU fallback.

    @return: Cached easyocr.Reader instance.
    """
    global _easyocr_reader
    if _easyocr_reader is not None:
        return _easyocr_reader

    with _easyocr_lock:
        if _easyocr_reader is None:
            import easyocr
            import torch

            use_gpu = torch.cuda.is_available() or (
                hasattr(torch.backends, "mps") and torch.backends.mps.is_available()
            )
            try:
                _easyocr_reader = easyocr.Reader(["en"], gpu=use_gpu)
            except Exception as exc:
                logger.warning("EasyOCR GPU initialization failed (%s); falling back to CPU", exc)
                _easyocr_reader = easyocr.Reader(["en"], gpu=False)
    return _easyocr_reader


def _paddle_has_cuda() -> bool:
    """
    Check whether the installed PaddlePaddle runtime supports NVIDIA CUDA.

    @return: True if CUDA is compiled and at least one GPU device is available.
    """
    try:
        import paddle

        return bool(paddle.device.is_compiled_with_cuda() and paddle.device.cuda.device_count() > 0)
    except Exception:
        return False


def _get_paddleocr_reader() -> Any:
    """
    Lazily initialize and cache the PaddleOCR English reader instance with CUDA detection and CPU fallback.

    @return: Cached PaddleOCR instance.
    """
    global _paddleocr_reader
    if _paddleocr_reader is not None:
        return _paddleocr_reader

    with _paddleocr_lock:
        if _paddleocr_reader is None:
            from paddleocr import PaddleOCR

            use_cuda = _paddle_has_cuda()
            try:
                _paddleocr_reader = PaddleOCR(
                    use_angle_cls=True,
                    lang="en",
                    show_log=False,
                    use_gpu=use_cuda
                )
            except TypeError:
                _paddleocr_reader = PaddleOCR(
                    use_textline_orientation=True,
                    lang="en",
                    device="gpu:0" if use_cuda else "cpu"
                )
    return _paddleocr_reader


def _extract_tesseract(binary_image: Any) -> str:
    """
    Run Tesseract OCR on a preprocessed grayscale or binarized image.

    @param binary_image: Preprocessed numpy image array.
    @return: Raw extracted text string.
    """
    import pytesseract

    return pytesseract.image_to_string(binary_image, lang="eng", config="--psm 6")


def _extract_easyocr(rgb_image: Any) -> str:
    """
    Run EasyOCR on an RGB image array and join detected text lines.

    @param rgb_image: Preprocessed RGB numpy image array.
    @return: Raw extracted text string.
    """
    reader = _get_easyocr_reader()
    with _easyocr_infer_lock:
        lines = reader.readtext(rgb_image, detail=0, paragraph=False)
    return "\n".join(str(line) for line in lines if str(line).strip())


def _extract_paddleocr(rgb_image: Any) -> str:
    """
    Run PaddleOCR on an RGB image array supporting both PaddleOCR v2 and v3 output formats.

    @param rgb_image: Preprocessed RGB numpy image array.
    @return: Raw extracted text string.
    """
    reader = _get_paddleocr_reader()
    with _paddleocr_infer_lock:
        raw_output = reader.ocr(rgb_image)
    if not raw_output:
        return ""

    extracted_lines: list[str] = []
    for entry in raw_output:
        if entry is None:
            continue
        if isinstance(entry, dict) and "rec_texts" in entry:
            extracted_lines.extend(str(t) for t in entry["rec_texts"] if str(t).strip())
        elif isinstance(entry, list):
            for item in entry:
                if isinstance(item, (list, tuple)) and len(item) >= 2:
                    text_part = item[1]
                    if isinstance(text_part, (list, tuple)) and text_part:
                        extracted_lines.append(str(text_part[0]))
                    elif isinstance(text_part, str):
                        extracted_lines.append(text_part)
    return "\n".join(extracted_lines)


def run_ocr_engine(
    image_bytes: bytes,
    engine_name: str,
    use_preprocessing: bool = True,
    preprocessed: tuple[Any, Any] | None = None
) -> dict[str, Any]:
    """
    Execute a single OCR engine with OpenCV preprocessing, text cleaning, and regex dosage parsing.

    @param image_bytes: Raw prescription image bytes.
    @param engine_name: Engine identifier ('tesseract', 'easyocr', or 'paddleocr').
    @param use_preprocessing: Whether to apply OpenCV preprocessing prior to OCR.
    @param preprocessed: Optional precomputed (binary_img, rgb_img) tuple to avoid redundant preprocessing.
    @return: Structured OCR engine result containing raw/cleaned text, latency, and parsed schedule.
    """
    normalized_engine = engine_name.strip().lower()
    if normalized_engine not in SUPPORTED_ENGINES:
        raise ValueError(f"Unsupported OCR engine '{engine_name}'. Expected one of {SUPPORTED_ENGINES}.")

    start = time.perf_counter()
    try:
        if preprocessed is not None:
            binary_img, rgb_img = preprocessed
        else:
            binary_img, rgb_img = preprocess_prescription_image(
                image_bytes,
                use_preprocessing=use_preprocessing
            )

        if normalized_engine == "tesseract":
            raw_text = _extract_tesseract(binary_img)
        elif normalized_engine == "easyocr":
            raw_text = _extract_easyocr(rgb_img)
        else:
            raw_text = _extract_paddleocr(rgb_img)

        latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
        cleaned_text = clean_ocr_text(raw_text)
        parsed = parse_prescription_text(cleaned_text)

        return {
            "engine": normalized_engine,
            "available": True,
            "error": None,
            "raw_text": raw_text.strip(),
            "cleaned_text": cleaned_text,
            "latency_ms": latency_ms,
            "parsed_diagnosis": parsed["diagnosis"],
            "parsed_medications": parsed["medications"]
        }
    except ImportError:
        latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
        return {
            "engine": normalized_engine,
            "available": False,
            "error": f"Required dependency for {normalized_engine} is not installed on the server.",
            "raw_text": "",
            "cleaned_text": "",
            "latency_ms": latency_ms,
            "parsed_diagnosis": None,
            "parsed_medications": []
        }
    except Exception:
        logger.exception("OCR engine '%s' failed during execution", normalized_engine)
        latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
        return {
            "engine": normalized_engine,
            "available": False,
            "error": f"{normalized_engine} could not process this image.",
            "raw_text": "",
            "cleaned_text": "",
            "latency_ms": latency_ms,
            "parsed_diagnosis": None,
            "parsed_medications": []
        }


def compare_ocr_engines(
    image_bytes: bytes,
    use_preprocessing: bool = True
) -> list[dict[str, Any]]:
    """
    Run Tesseract, EasyOCR, and PaddleOCR on the same prescription scan for comparative evaluation.

    @param image_bytes: Raw prescription image bytes.
    @param use_preprocessing: Whether to apply OpenCV preprocessing prior to OCR.
    @return: List of structured OCR engine results across all supported engines.
    """
    try:
        shared_preprocessed = preprocess_prescription_image(
            image_bytes,
            use_preprocessing=use_preprocessing
        )
    except Exception:
        logger.exception("Failed to preprocess image for OCR engine comparison")
        shared_preprocessed = None

    return [
        run_ocr_engine(
            image_bytes,
            engine,
            use_preprocessing=use_preprocessing,
            preprocessed=shared_preprocessed
        )
        for engine in SUPPORTED_ENGINES
    ]
