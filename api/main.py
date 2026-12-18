"""FastAPI backend for EuroSAT Studio (ResNet-18 vs MobileNetV2).

Run from the repository root so `inference.py` can be imported directly:
    uvicorn api.main:app --host 127.0.0.1 --port 8000
"""
from __future__ import annotations

import asyncio
import csv
import hashlib
import io
import json
import os
import sys
import time
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, HTTPException, Response, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from PIL import Image, ImageOps, UnidentifiedImageError

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import inference  # noqa: E402

ASSETS_DIR = ROOT / "assets"
RESULTS_DIR = ROOT / "results"

MAX_FILE_BYTES = 5 * 1024 * 1024  # 5 MiB
READ_CHUNK_BYTES = 64 * 1024  # 64 KiB
MAX_IMAGE_PIXELS = 16_000_000  # 16 megapixels
ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG"}

# Guard Pillow globally against decompression bombs before any full decode.
Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS

SAMPLE_ALLOWLIST: tuple[dict[str, str], ...] = (
    {
        "id": "forest",
        "filename": "Forest_241.jpg",
        "label": "Hutan",
        "accessible_name": "Contoh EuroSAT: Hutan",
        "mime_type": "image/jpeg",
    },
    {
        "id": "residential",
        "filename": "Residential_2870.jpg",
        "label": "Permukiman",
        "accessible_name": "Contoh EuroSAT: Permukiman",
        "mime_type": "image/jpeg",
    },
    {
        "id": "sealake",
        "filename": "SeaLake_95.jpg",
        "label": "Laut / danau",
        "accessible_name": "Contoh EuroSAT: Laut / danau",
        "mime_type": "image/jpeg",
    },
)
SAMPLE_BY_ID = {item["id"]: item for item in SAMPLE_ALLOWLIST}

CHART_ALLOWLIST: dict[str, dict[str, str]] = {
    "ResNet18_training_curves.png": {
        "model": "ResNet18",
        "kind": "training_curves",
        "title": "Kurva training & validasi ResNet-18",
        "alt": (
            "Grafik loss, accuracy, dan Macro-F1 training serta validasi ResNet-18 "
            "selama 3 epoch head training dan 5 epoch fine-tuning pada EuroSAT RGB."
        ),
    },
    "MobileNetV2_training_curves.png": {
        "model": "MobileNetV2",
        "kind": "training_curves",
        "title": "Kurva training & validasi MobileNetV2",
        "alt": (
            "Grafik loss, accuracy, dan Macro-F1 training serta validasi MobileNetV2 "
            "selama 3 epoch head training dan 5 epoch fine-tuning pada EuroSAT RGB."
        ),
    },
    "ResNet18_confusion_matrix.png": {
        "model": "ResNet18",
        "kind": "confusion_matrix",
        "title": "Confusion matrix ResNet-18 (4.050 citra uji)",
        "alt": (
            "Matriks konfusi 10 kelas ResNet-18 pada 4.050 citra test EuroSAT RGB "
            "dengan akurasi uji 96,25%."
        ),
    },
    "MobileNetV2_confusion_matrix.png": {
        "model": "MobileNetV2",
        "kind": "confusion_matrix",
        "title": "Confusion matrix MobileNetV2 (4.050 citra uji)",
        "alt": (
            "Matriks konfusi 10 kelas MobileNetV2 pada 4.050 citra test EuroSAT RGB "
            "dengan akurasi uji 95,88%."
        ),
    },
}

DISCLAIMER_ID = (
    "Probabilitas tinggi belum menjamin kebenaran, terutama untuk foto di luar "
    "domain citra satelit EuroSAT."
)


def parse_allowed_origins() -> list[str]:
    raw = os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    )
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def parse_max_concurrency() -> int:
    raw = os.getenv("MAX_CONCURRENT_INFERENCE", "2").strip()
    try:
        value = int(raw)
        return max(1, min(value, 8))
    except ValueError:
        return 2


def verify_full_checkpoint_sha256(name: str) -> None:
    """Verify SHA-256 of a full .pt checkpoint before calling inference.load_model.

    inference.py already checks SHA-256 when reassembling models/chunks/*.part*,
    so this closes the gap for full models/<name>_best.pt files without modifying
    inference.py.
    """
    full_file = inference.CHECKPOINT_DIR / f"{name}_best.pt"
    if not full_file.exists():
        return
    expected = inference.EXPECTED_SHA256.get(name)
    if not expected:
        raise ValueError(f"Checksum referensi tidak tersedia untuk {name}.")
    digest = hashlib.sha256()
    with full_file.open("rb") as handle:
        while True:
            chunk = handle.read(1024 * 1024)
            if not chunk:
                break
            digest.update(chunk)
    if digest.hexdigest() != expected:
        raise ValueError(f"Verifikasi SHA-256 gagal untuk bobot {name}.")


@dataclass
class ModelSlot:
    model: Any
    classes: list[str]
    image_size: int


@dataclass
class ModelRegistry:
    slots: dict[str, ModelSlot] = field(default_factory=dict)
    errors: dict[str, str] = field(default_factory=dict)

    @property
    def ready(self) -> bool:
        return all(name in self.slots for name in inference.MODEL_NAMES)

    def load_all(self) -> None:
        self.slots.clear()
        self.errors.clear()
        for name in inference.MODEL_NAMES:
            try:
                verify_full_checkpoint_sha256(name)
                model, classes, image_size = inference.load_model(name)
                self.slots[name] = ModelSlot(
                    model=model,
                    classes=list(classes),
                    image_size=int(image_size),
                )
            except FileNotFoundError:
                self.errors[name] = "Checkpoint model tidak ditemukan."
            except ValueError:
                self.errors[name] = "Integritas checkpoint model tidak valid."
            except Exception:
                self.errors[name] = "Model gagal dimuat."

    def health_payload(self) -> dict[str, Any]:
        models_info: dict[str, dict[str, Any]] = {}
        for name in inference.MODEL_NAMES:
            loaded = name in self.slots
            entry: dict[str, Any] = {"loaded": loaded}
            if loaded:
                entry["image_size"] = self.slots[name].image_size
                entry["num_classes"] = len(self.slots[name].classes)
            elif name in self.errors:
                entry["reason"] = self.errors[name]
            models_info[name] = entry
        return {
            "status": "ready" if self.ready else "degraded",
            "ready": self.ready,
            "models": models_info,
        }


async def read_upload_bounded(upload: UploadFile, max_bytes: int = MAX_FILE_BYTES) -> bytes:
    """Stream upload in fixed chunks and abort immediately once max_bytes is exceeded."""
    buffer = bytearray()
    while True:
        chunk = await upload.read(READ_CHUNK_BYTES)
        if not chunk:
            break
        if len(buffer) + len(chunk) > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="Ukuran berkas melebihi batas maksimum 5 MiB.",
            )
        buffer.extend(chunk)
    return bytes(buffer)


def validate_image_bytes(raw_bytes: bytes) -> dict[str, Any]:
    """Validate single-frame JPEG/PNG integrity and pixel bounds without mutating bytes."""
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Berkas citra kosong. Pilih file JPEG atau PNG yang valid.",
        )

    is_jpeg_magic = raw_bytes.startswith(b"\xff\xd8\xff")
    is_png_magic = raw_bytes.startswith(b"\x89PNG\r\n\x1a\n")

    # Pass 1: inspect header, format, frame count, pixel count, and verify integrity.
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            fmt = (img.format or "").upper()
            if fmt not in ALLOWED_IMAGE_FORMATS:
                raise HTTPException(
                    status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                    detail="Format berkas tidak didukung. Gunakan citra JPEG atau PNG.",
                )
            if getattr(img, "is_animated", False) or getattr(img, "n_frames", 1) > 1:
                raise HTTPException(
                    status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                    detail="Hanya citra JPEG atau PNG satu frame yang didukung.",
                )
            width, height = img.size
            if width <= 0 or height <= 0:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Dimensi citra tidak valid.",
                )
            if width * height > MAX_IMAGE_PIXELS:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Resolusi citra melebihi batas maksimum 16 megapiksel.",
                )
            img.verify()
    except HTTPException:
        raise
    except Image.DecompressionBombError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Resolusi citra melebihi batas keamanan 16 megapiksel.",
        ) from None
    except UnidentifiedImageError:
        if is_jpeg_magic or is_png_magic:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Berkas citra rusak atau tidak lengkap.",
            ) from None
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Format berkas tidak didukung. Gunakan citra JPEG atau PNG yang asli.",
        ) from None
    except (OSError, SyntaxError, ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Berkas citra rusak dan tidak dapat diproses.",
        ) from None

    # Pass 2: reopen after verify() and force full pixel decode to catch truncated payloads.
    try:
        with Image.open(io.BytesIO(raw_bytes)) as reopened:
            fmt = (reopened.format or "").upper()
            reopened.load()
            if reopened.width * reopened.height > MAX_IMAGE_PIXELS:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Resolusi citra melebihi batas maksimum 16 megapiksel.",
                )
            oriented = ImageOps.exif_transpose(reopened)
            disp_width, disp_height = oriented.size
    except HTTPException:
        raise
    except Image.DecompressionBombError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Resolusi citra melebihi batas keamanan 16 megapiksel.",
        ) from None
    except (OSError, SyntaxError, ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Berkas citra rusak atau terpotong saat dibaca.",
        ) from None

    return {
        "width": int(disp_width),
        "height": int(disp_height),
        "format": fmt,
        "size_bytes": len(raw_bytes),
    }


def run_dual_inference(registry: ModelRegistry, raw_bytes: bytes) -> dict[str, Any]:
    """Run both models on identical bytes using inference.predict directly."""
    outputs: dict[str, dict[str, Any]] = {}
    classes_ref: list[str] = []
    started = time.perf_counter()
    for name in inference.MODEL_NAMES:
        slot = registry.slots[name]
        classes_ref = slot.classes
        # Pass a freshly opened PIL Image directly so inference.prepare_image runs once.
        with Image.open(io.BytesIO(raw_bytes)) as fresh_img:
            outputs[name] = inference.predict(
                slot.model,
                slot.classes,
                slot.image_size,
                fresh_img,
            )
    elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
    resnet_cls = outputs["ResNet18"]["predicted_class"]
    mobilenet_cls = outputs["MobileNetV2"]["predicted_class"]
    return {
        "models": outputs,
        "agreement": bool(resnet_cls == mobilenet_cls),
        "classes": classes_ref,
        "inference_ms": elapsed_ms,
    }


def read_classification_report(csv_path: Path, class_names: list[str]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    class_set = set(class_names)
    with csv_path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            label = (row.get("") or "").strip()
            if label in class_set:
                rows.append(
                    {
                        "class_name": label,
                        "precision": float(row["precision"]),
                        "recall": float(row["recall"]),
                        "f1_score": float(row["f1-score"]),
                        "support": int(round(float(row["support"]))),
                    }
                )
    return rows


def read_history_csv(csv_path: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    with csv_path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            rows.append(
                {
                    "stage": row["stage"].strip(),
                    "epoch": int(row["epoch"]),
                    "train_loss": float(row["train_loss"]),
                    "train_accuracy": float(row["train_accuracy"]),
                    "train_macro_f1": float(row["train_macro_f1"]),
                    "val_loss": float(row["val_loss"]),
                    "val_accuracy": float(row["val_accuracy"]),
                    "val_macro_f1": float(row["val_macro_f1"]),
                }
            )
    return rows


def build_metrics_payload() -> dict[str, Any]:
    metadata_path = RESULTS_DIR / "run_metadata.json"
    comparison_path = RESULTS_DIR / "model_comparison.csv"
    if not metadata_path.exists() or not comparison_path.exists():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Artefak evaluasi eksperimen tidak tersedia.",
        )

    metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
    class_names = list(metadata.get("class_names", []))

    models_rows: list[dict[str, Any]] = []
    with comparison_path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            models_rows.append(
                {
                    "model": row["model"].strip(),
                    "test_accuracy": float(row["test_accuracy"]),
                    "test_macro_precision": float(row["test_macro_precision"]),
                    "test_macro_recall": float(row["test_macro_recall"]),
                    "test_macro_f1": float(row["test_macro_f1"]),
                    "best_validation_macro_f1": float(row["best_validation_macro_f1"]),
                }
            )

    per_class: dict[str, list[dict[str, Any]]] = {}
    history: dict[str, list[dict[str, Any]]] = {}
    for name in inference.MODEL_NAMES:
        report_path = RESULTS_DIR / f"{name}_classification_report.csv"
        if report_path.exists():
            per_class[name] = read_classification_report(report_path, class_names)
        hist_path = RESULTS_DIR / f"{name}_history.csv"
        if hist_path.exists():
            history[name] = read_history_csv(hist_path)

    charts: list[dict[str, str]] = []
    for filename, info in CHART_ALLOWLIST.items():
        if (RESULTS_DIR / filename).exists():
            charts.append(
                {
                    "id": filename.removesuffix(".png"),
                    "model": info["model"],
                    "kind": info["kind"],
                    "title": info["title"],
                    "alt": info["alt"],
                    "url": f"/api/results/{filename}",
                }
            )

    return {
        "title": metadata.get("title", "UAP EuroSAT ResNet18 vs MobileNetV2"),
        "dataset": metadata.get("dataset", "EuroSAT RGB"),
        "dataset_count": int(metadata.get("dataset_count", 27000)),
        "seed": int(metadata.get("seed", 42)),
        "image_size": int(metadata.get("image_size", 160)),
        "class_names": class_names,
        "split_counts": metadata.get("split_counts", {}),
        "unit": "proportion",
        "sources": [
            "results/model_comparison.csv",
            "results/run_metadata.json",
            "results/ResNet18_classification_report.csv",
            "results/MobileNetV2_classification_report.csv",
        ],
        "protocol": {
            "batch_size": metadata.get("batch_size"),
            "epochs_head": metadata.get("epochs_head"),
            "epochs_fine": metadata.get("epochs_fine"),
            "optimizer": metadata.get("optimizer"),
            "pretraining": metadata.get("pretraining"),
            "augmentation": metadata.get("augmentation"),
            "selection": metadata.get("selection"),
            "evaluation": metadata.get("evaluation"),
        },
        "models": models_rows,
        "per_class": per_class,
        "history": history,
        "charts": charts,
        "csv_download_url": "/api/metrics.csv",
    }


def create_app() -> FastAPI:
    @asynccontextmanager
    async def lifespan(application: FastAPI):
        registry = ModelRegistry()
        await asyncio.to_thread(registry.load_all)
        application.state.registry = registry
        application.state.inference_semaphore = asyncio.Semaphore(parse_max_concurrency())
        yield

    application = FastAPI(
        title="EuroSAT Studio API",
        version="1.0.0",
        lifespan=lifespan,
    )

    allow_origin_regex = os.getenv("ALLOWED_ORIGIN_REGEX", "").strip() or None

    application.add_middleware(
        CORSMiddleware,
        allow_origins=parse_allowed_origins(),
        allow_origin_regex=allow_origin_regex,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    @application.get("/api/health")
    async def get_health() -> JSONResponse:
        registry: ModelRegistry = application.state.registry
        payload = registry.health_payload()
        code = status.HTTP_200_OK if registry.ready else status.HTTP_503_SERVICE_UNAVAILABLE
        return JSONResponse(status_code=code, content=payload)

    @application.get("/api/samples")
    async def get_samples() -> dict[str, Any]:
        items: list[dict[str, Any]] = []
        for sample in SAMPLE_ALLOWLIST:
            path = ASSETS_DIR / sample["filename"]
            if not path.exists():
                continue
            raw = path.read_bytes()
            with Image.open(io.BytesIO(raw)) as img:
                width, height = img.size
            items.append(
                {
                    "id": sample["id"],
                    "label": sample["label"],
                    "accessible_name": sample["accessible_name"],
                    "filename": sample["filename"],
                    "url": f"/api/samples/{sample['id']}/image",
                    "width": int(width),
                    "height": int(height),
                    "size_bytes": len(raw),
                    "mime_type": sample["mime_type"],
                }
            )
        return {"samples": items}

    @application.get("/api/samples/{sample_id}/image")
    async def get_sample_image(sample_id: str) -> Response:
        sample = SAMPLE_BY_ID.get(sample_id)
        if not sample:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Citra contoh tidak ditemukan.",
            )
        path = ASSETS_DIR / sample["filename"]
        if not path.exists():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Berkas citra contoh tidak tersedia.",
            )
        return Response(
            content=path.read_bytes(),
            media_type=sample["mime_type"],
            headers={"Cache-Control": "public, max-age=3600"},
        )

    @application.post("/api/predict")
    async def post_predict(file: UploadFile = File(...)) -> dict[str, Any]:
        registry: ModelRegistry = application.state.registry
        if not registry.ready:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "Kedua model belum siap untuk perbandingan. Periksa kelengkapan "
                    "checkpoint model pada server."
                ),
            )

        raw_bytes = await read_upload_bounded(file, MAX_FILE_BYTES)
        image_meta = await asyncio.to_thread(validate_image_bytes, raw_bytes)

        semaphore: asyncio.Semaphore = application.state.inference_semaphore
        async with semaphore:
            prediction = await asyncio.to_thread(run_dual_inference, registry, raw_bytes)

        return {
            **prediction,
            "image": image_meta,
            "disclaimer": DISCLAIMER_ID,
        }

    @application.get("/api/metrics")
    async def get_metrics() -> dict[str, Any]:
        return await asyncio.to_thread(build_metrics_payload)

    @application.get("/api/metrics.csv")
    async def get_metrics_csv() -> Response:
        csv_path = RESULTS_DIR / "model_comparison.csv"
        if not csv_path.exists():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Berkas CSV perbandingan tidak ditemukan.",
            )
        return Response(
            content=csv_path.read_bytes(),
            media_type="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": 'attachment; filename="model_comparison.csv"',
            },
        )

    @application.get("/api/results/{asset_name}")
    async def get_result_chart(asset_name: str) -> Response:
        if asset_name not in CHART_ALLOWLIST:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Grafik evaluasi tidak ditemukan.",
            )
        chart_path = RESULTS_DIR / asset_name
        if not chart_path.exists():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Berkas grafik evaluasi tidak tersedia.",
            )
        return Response(
            content=chart_path.read_bytes(),
            media_type="image/png",
            headers={"Cache-Control": "public, max-age=3600"},
        )

    return application


app = create_app()
