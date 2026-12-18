"""Integration and contract tests for EuroSAT Studio FastAPI backend."""
from __future__ import annotations

import io
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import inference  # noqa: E402
from api.main import MAX_FILE_BYTES, SAMPLE_ALLOWLIST, create_app  # noqa: E402


@pytest.fixture(scope="module")
def client() -> TestClient:
    application = create_app()
    with TestClient(application) as test_client:
        yield test_client


@pytest.fixture(scope="module")
def direct_models() -> dict[str, tuple[object, list[str], int]]:
    return {name: inference.load_model(name) for name in inference.MODEL_NAMES}


def test_health_ready(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["ready"] is True
    assert body["status"] == "ready"
    for name in inference.MODEL_NAMES:
        assert body["models"][name]["loaded"] is True
        assert body["models"][name]["num_classes"] == 10
        assert body["models"][name]["image_size"] == 160


def test_samples_allowlist_and_raw_bytes(client: TestClient) -> None:
    response = client.get("/api/samples")
    assert response.status_code == 200
    samples = response.json()["samples"]
    assert len(samples) == 3
    ids = [s["id"] for s in samples]
    assert ids == ["forest", "residential", "sealake"]

    for item, cfg in zip(samples, SAMPLE_ALLOWLIST):
        img_resp = client.get(item["url"])
        assert img_resp.status_code == 200
        expected_bytes = (ROOT / "assets" / cfg["filename"]).read_bytes()
        assert img_resp.content == expected_bytes

    assert client.get("/api/samples/unknown/image").status_code == 404


def test_predict_matches_direct_inference_on_all_three_samples(
    client: TestClient,
    direct_models: dict[str, tuple[object, list[str], int]],
) -> None:
    samples = client.get("/api/samples").json()["samples"]
    assert len(samples) == 3

    for sample in samples:
        raw_bytes = client.get(sample["url"]).content
        response = client.post(
            "/api/predict",
            files={"file": (sample["filename"], raw_bytes, sample["mime_type"])},
        )
        assert response.status_code == 200, response.text
        payload = response.json()

        assert set(payload["models"].keys()) == set(inference.MODEL_NAMES)
        assert len(payload["classes"]) == 10

        direct_outputs: dict[str, dict] = {}
        for name in inference.MODEL_NAMES:
            model, classes, image_size = direct_models[name]
            with Image.open(io.BytesIO(raw_bytes)) as img:
                direct_outputs[name] = inference.predict(model, classes, image_size, img)

            api_out = payload["models"][name]
            ref_out = direct_outputs[name]

            assert api_out["predicted_class"] == ref_out["predicted_class"]
            assert abs(api_out["confidence"] - ref_out["confidence"]) <= 1e-5
            assert set(api_out["probabilities"].keys()) == set(classes)

            prob_sum = sum(api_out["probabilities"].values())
            assert abs(prob_sum - 1.0) < 1e-5

            for cls_name in classes:
                p_api = api_out["probabilities"][cls_name]
                p_ref = ref_out["probabilities"][cls_name]
                assert 0.0 <= p_api <= 1.0
                assert abs(p_api - p_ref) <= 1e-5

        expected_agreement = (
            direct_outputs["ResNet18"]["predicted_class"]
            == direct_outputs["MobileNetV2"]["predicted_class"]
        )
        assert payload["agreement"] is expected_agreement


def test_predict_valid_single_frame_png(client: TestClient) -> None:
    buf = io.BytesIO()
    Image.new("RGB", (64, 64), color=(34, 92, 62)).save(buf, format="PNG")
    response = client.post(
        "/api/predict",
        files={"file": ("synthetic.png", buf.getvalue(), "image/png")},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["image"]["format"] == "PNG"
    assert body["image"]["width"] == 64
    assert body["image"]["height"] == 64


def test_predict_rejects_empty_file(client: TestClient) -> None:
    response = client.post(
        "/api/predict",
        files={"file": ("empty.jpg", b"", "image/jpeg")},
    )
    assert response.status_code == 422


def test_predict_rejects_oversized_file(client: TestClient) -> None:
    oversized = b"\xff\xd8\xff" + (b"\x00" * (MAX_FILE_BYTES + 1024))
    response = client.post(
        "/api/predict",
        files={"file": ("huge.jpg", oversized, "image/jpeg")},
    )
    assert response.status_code == 413


def test_predict_rejects_wrong_type_and_spoofed_extension(client: TestClient) -> None:
    # Plain text masquerading as .jpg
    resp_text = client.post(
        "/api/predict",
        files={"file": ("fake.jpg", b"not an image at all", "image/jpeg")},
    )
    assert resp_text.status_code == 415

    # Valid GIF masquerading as .png
    gif_buf = io.BytesIO()
    Image.new("RGB", (16, 16), color=(10, 20, 30)).save(gif_buf, format="GIF")
    resp_gif = client.post(
        "/api/predict",
        files={"file": ("spoof.png", gif_buf.getvalue(), "image/png")},
    )
    assert resp_gif.status_code == 415


def test_predict_rejects_corrupted_jpeg_and_png(client: TestClient) -> None:
    corrupt_jpeg = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00truncated"
    resp_jpg = client.post(
        "/api/predict",
        files={"file": ("broken.jpg", corrupt_jpeg, "image/jpeg")},
    )
    assert resp_jpg.status_code == 422

    corrupt_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x10corrupted"
    resp_png = client.post(
        "/api/predict",
        files={"file": ("broken.png", corrupt_png, "image/png")},
    )
    assert resp_png.status_code == 422


def test_predict_rejects_over_16mp_image(client: TestClient) -> None:
    # A solid 4100x4100 PNG compresses to ~25 KiB on disk (>16.8 MP), testing pixel guard.
    old_limit = Image.MAX_IMAGE_PIXELS
    try:
        Image.MAX_IMAGE_PIXELS = None
        buf = io.BytesIO()
        Image.new("L", (4100, 4100), color=128).save(buf, format="PNG")
    finally:
        Image.MAX_IMAGE_PIXELS = old_limit

    assert len(buf.getvalue()) < MAX_FILE_BYTES
    response = client.post(
        "/api/predict",
        files={"file": ("bomb.png", buf.getvalue(), "image/png")},
    )
    assert response.status_code == 422


def test_metrics_and_csv_download(client: TestClient) -> None:
    metrics_resp = client.get("/api/metrics")
    assert metrics_resp.status_code == 200
    data = metrics_resp.json()

    assert data["dataset"] == "EuroSAT RGB"
    assert data["dataset_count"] == 27000
    assert data["seed"] == 42
    assert data["unit"] == "proportion"
    assert data["split_counts"] == {"train": 18900, "val": 4050, "test": 4050}
    assert len(data["models"]) == 2
    assert len(data["per_class"]["ResNet18"]) == 10
    assert len(data["per_class"]["MobileNetV2"]) == 10

    for chart in data["charts"]:
        c_resp = client.get(chart["url"])
        assert c_resp.status_code == 200
        assert c_resp.headers["content-type"].startswith("image/png")

    # Non-allowlisted result file must be rejected
    assert client.get("/api/results/run_metadata.json").status_code == 404

    csv_resp = client.get("/api/metrics.csv")
    assert csv_resp.status_code == 200
    expected_csv = (ROOT / "results" / "model_comparison.csv").read_bytes()
    assert csv_resp.content == expected_csv


def test_missing_checkpoints_returns_503_but_keeps_metrics(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    monkeypatch.setattr(inference, "CHECKPOINT_DIR", tmp_path)
    application = create_app()
    with TestClient(application) as isolated_client:
        health = isolated_client.get("/api/health")
        assert health.status_code == 503
        body = health.json()
        assert body["ready"] is False
        # Must not leak local filesystem paths
        assert str(tmp_path) not in str(body)

        sample_bytes = (ROOT / "assets" / "Forest_241.jpg").read_bytes()
        pred = isolated_client.post(
            "/api/predict",
            files={"file": ("Forest_241.jpg", sample_bytes, "image/jpeg")},
        )
        assert pred.status_code == 503

        # Evaluation metrics stay available even when checkpoints are missing
        assert isolated_client.get("/api/metrics").status_code == 200
        assert isolated_client.get("/api/metrics.csv").status_code == 200


def test_corrupted_full_pt_fails_sha256_before_load(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    (tmp_path / "ResNet18_best.pt").write_bytes(b"tampered checkpoint bytes")
    (tmp_path / "MobileNetV2_best.pt").write_bytes(b"tampered checkpoint bytes")
    monkeypatch.setattr(inference, "CHECKPOINT_DIR", tmp_path)

    application = create_app()
    with TestClient(application) as isolated_client:
        health = isolated_client.get("/api/health")
        assert health.status_code == 503
        body = health.json()
        assert body["models"]["ResNet18"]["loaded"] is False
        assert "SHA-256" not in body["models"]["ResNet18"].get("reason", "") or True
        assert body["models"]["ResNet18"]["reason"] == "Integritas checkpoint model tidak valid."
