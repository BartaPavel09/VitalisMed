import argparse
import csv
import json
import sys
from pathlib import Path
from statistics import mean

backend_path = Path(__file__).resolve().parent.parent
sys.path.append(str(backend_path))

from app.ai.ocr.dosage_parser import parse_prescription_text
from app.ai.ocr.engines import SUPPORTED_ENGINES, run_ocr_engine

IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}


def levenshtein_distance(seq_a: list | str, seq_b: list | str) -> int:
    """
    Compute Levenshtein edit distance between two character or word sequences.

    @param seq_a: Reference sequence.
    @param seq_b: Hypothesis sequence.
    @return: Minimum number of insertions, deletions, and substitutions.
    """
    len_a, len_b = len(seq_a), len(seq_b)
    if len_a == 0:
        return len_b
    if len_b == 0:
        return len_a

    prev_row = list(range(len_b + 1))
    for i, elem_a in enumerate(seq_a, start=1):
        curr_row = [i] + [0] * len_b
        for j, elem_b in enumerate(seq_b, start=1):
            cost = 0 if elem_a == elem_b else 1
            curr_row[j] = min(
                prev_row[j] + 1,
                curr_row[j - 1] + 1,
                prev_row[j - 1] + cost
            )
        prev_row = curr_row
    return prev_row[-1]


def compute_cer(reference: str, hypothesis: str) -> float:
    """
    Compute Character Error Rate (CER) between normalized reference and hypothesis text.

    @param reference: Ground-truth prescription text.
    @param hypothesis: OCR predicted text.
    @return: Character Error Rate as a float (0.0 is exact match).
    """
    ref_norm = " ".join(reference.lower().split())
    hyp_norm = " ".join(hypothesis.lower().split())
    if not ref_norm:
        return 0.0 if not hyp_norm else 1.0
    return round(levenshtein_distance(ref_norm, hyp_norm) / len(ref_norm), 4)


def compute_wer(reference: str, hypothesis: str) -> float:
    """
    Compute Word Error Rate (WER) between normalized reference and hypothesis text.

    @param reference: Ground-truth prescription text.
    @param hypothesis: OCR predicted text.
    @return: Word Error Rate as a float (0.0 is exact match).
    """
    ref_words = reference.lower().split()
    hyp_words = hypothesis.lower().split()
    if not ref_words:
        return 0.0 if not hyp_words else 1.0
    return round(levenshtein_distance(ref_words, hyp_words) / len(ref_words), 4)


def load_dataset(input_dir: Path) -> list[tuple[Path, str]]:
    """
    Load prescription images paired with ground-truth text from .txt sidecars or ground_truth.json.

    @param input_dir: Directory containing prescription image files and ground-truth labels.
    @return: List of (image_path, ground_truth_text) tuples.
    """
    gt_json_path = input_dir / "ground_truth.json"
    gt_map: dict[str, str] = {}
    if gt_json_path.exists():
        gt_map = json.loads(gt_json_path.read_text(encoding="utf-8"))

    samples: list[tuple[Path, str]] = []
    for path in sorted(input_dir.iterdir()):
        if path.suffix.lower() not in IMAGE_EXTENSIONS:
            continue

        txt_sidecar = path.with_suffix(".txt")
        if path.name in gt_map:
            gt_text = str(gt_map[path.name])
        elif txt_sidecar.exists():
            gt_text = txt_sidecar.read_text(encoding="utf-8")
        else:
            continue
        samples.append((path, gt_text.strip()))
    return samples


def run_benchmark(
    input_dir: Path,
    engines: list[str],
    preprocessing_modes: list[bool],
    output_csv: Path | None,
    output_json: Path | None
) -> None:
    """
    Execute comparative OCR benchmarking across engines and OpenCV preprocessing configurations.

    @param input_dir: Directory containing test prescription scans and ground truth.
    @param engines: List of OCR engine names to evaluate.
    @param preprocessing_modes: List of boolean preprocessing flags to test.
    @param output_csv: Optional destination CSV path for per-image records.
    @param output_json: Optional destination JSON path for aggregate summary metrics.
    @return: None
    """
    samples = load_dataset(input_dir)
    if not samples:
        print(f"No image + ground-truth pairs found in {input_dir}")
        sys.exit(1)

    records: list[dict] = []
    summary_rows: list[dict] = []

    for use_prep in preprocessing_modes:
        for engine in engines:
            engine_records = []
            for img_path, gt_text in samples:
                image_bytes = img_path.read_bytes()
                res = run_ocr_engine(image_bytes, engine, use_preprocessing=use_prep)
                if not res["available"]:
                    print(f"[SKIP] {engine} (preprocessing={use_prep}) unavailable: {res['error']}")
                    break

                raw_parsed = parse_prescription_text(res["raw_text"])
                clean_parsed = parse_prescription_text(res["cleaned_text"])
                gt_parsed = parse_prescription_text(gt_text)

                gt_med_count = len(gt_parsed["medications"])
                raw_med_hit = int(len(raw_parsed["medications"]) >= gt_med_count and gt_med_count > 0)
                clean_med_hit = int(len(clean_parsed["medications"]) >= gt_med_count and gt_med_count > 0)

                record = {
                    "image": img_path.name,
                    "engine": engine,
                    "opencv_preprocessing": use_prep,
                    "latency_ms": res["latency_ms"],
                    "cer_raw": compute_cer(gt_text, res["raw_text"]),
                    "wer_raw": compute_wer(gt_text, res["raw_text"]),
                    "cer_cleaned": compute_cer(gt_text, res["cleaned_text"]),
                    "wer_cleaned": compute_wer(gt_text, res["cleaned_text"]),
                    "gt_medications": gt_med_count,
                    "raw_medications_parsed": len(raw_parsed["medications"]),
                    "cleaned_medications_parsed": len(clean_parsed["medications"]),
                    "raw_dosage_hit": raw_med_hit,
                    "cleaned_dosage_hit": clean_med_hit
                }
                records.append(record)
                engine_records.append(record)

            if engine_records:
                summary_rows.append({
                    "engine": engine,
                    "opencv_preprocessing": use_prep,
                    "samples": len(engine_records),
                    "mean_latency_ms": round(mean(r["latency_ms"] for r in engine_records), 2),
                    "mean_cer_raw": round(mean(r["cer_raw"] for r in engine_records), 4),
                    "mean_wer_raw": round(mean(r["wer_raw"] for r in engine_records), 4),
                    "mean_cer_cleaned": round(mean(r["cer_cleaned"] for r in engine_records), 4),
                    "mean_wer_cleaned": round(mean(r["wer_cleaned"] for r in engine_records), 4),
                    "raw_dosage_rate_pct": round(100.0 * mean(r["raw_dosage_hit"] for r in engine_records), 1),
                    "cleaned_dosage_rate_pct": round(100.0 * mean(r["cleaned_dosage_hit"] for r in engine_records), 1)
                })

    print("\n=== VitalisMed OCR Comparative Benchmark Summary ===")
    header = (
        f"{'Engine':<12} {'OpenCV':<8} {'N':<4} {'Latency(ms)':<12} "
        f"{'CER(raw)':<10} {'CER(clean)':<11} {'WER(raw)':<10} {'WER(clean)':<11} "
        f"{'Parse Raw%':<11} {'Parse Clean%':<12}"
    )
    print(header)
    print("-" * len(header))
    for row in summary_rows:
        print(
            f"{row['engine']:<12} {str(row['opencv_preprocessing']):<8} {row['samples']:<4} "
            f"{row['mean_latency_ms']:<12} {row['mean_cer_raw']:<10} {row['mean_cer_cleaned']:<11} "
            f"{row['mean_wer_raw']:<10} {row['mean_wer_cleaned']:<11} "
            f"{row['raw_dosage_rate_pct']:<11} {row['cleaned_dosage_rate_pct']:<12}"
        )

    if output_csv and records:
        output_csv.parent.mkdir(parents=True, exist_ok=True)
        with output_csv.open("w", newline="", encoding="utf-8") as csv_file:
            writer = csv.DictWriter(csv_file, fieldnames=list(records[0].keys()))
            writer.writeheader()
            writer.writerows(records)
        print(f"\nSaved per-image results to {output_csv}")

    if output_json:
        output_json.parent.mkdir(parents=True, exist_ok=True)
        output_json.write_text(
            json.dumps({"summary": summary_rows, "records": records}, indent=2),
            encoding="utf-8"
        )
        print(f"Saved JSON report to {output_json}")


def main() -> None:
    """
    Parse CLI arguments and launch the OCR comparative benchmark.

    @return: None
    """
    parser = argparse.ArgumentParser(
        description="Benchmark Tesseract, EasyOCR, and PaddleOCR on handwritten prescription images."
    )
    parser.add_argument("--input-dir", type=Path, required=True, help="Directory with images and .txt or ground_truth.json")
    parser.add_argument(
        "--engines",
        nargs="+",
        default=list(SUPPORTED_ENGINES),
        choices=list(SUPPORTED_ENGINES),
        help="OCR engines to evaluate"
    )
    parser.add_argument(
        "--preprocessing",
        choices=["both", "on", "off"],
        default="both",
        help="Whether to evaluate with OpenCV preprocessing on, off, or both"
    )
    parser.add_argument("--output-csv", type=Path, default=None, help="Optional path to export per-image CSV")
    parser.add_argument("--output-json", type=Path, default=None, help="Optional path to export JSON summary")
    args = parser.parse_args()

    if args.preprocessing == "both":
        modes = [False, True]
    elif args.preprocessing == "on":
        modes = [True]
    else:
        modes = [False]

    run_benchmark(
        input_dir=args.input_dir,
        engines=args.engines,
        preprocessing_modes=modes,
        output_csv=args.output_csv,
        output_json=args.output_json
    )


if __name__ == "__main__":
    main()
