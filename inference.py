"""EuroSAT inference; mirrors notebook cell 12 (eval_tf) and cell 14 (build_model)."""
from pathlib import Path
import io
import hashlib
import torch
from torch import nn
from torchvision import transforms, models
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
CHECKPOINT_DIR = ROOT / "models"
MODEL_NAMES = ("ResNet18", "MobileNetV2")
# Model files uploaded to GitHub as small binary chunks to bypass connector size limits.
# Full .pt files in the downloadable ZIP are loaded directly; chunks are a fallback.
EXPECTED_SHA256 = {
    "ResNet18": "3c8a0d89e1fdb36c5966e97ab2ad6ce95fbe6a7ea0a26224638b4b627f6778f5",
    "MobileNetV2": "9fe5c01c5669328f6b77bacda2fb078421374387e920aec5d3a3ca424514df98",
}

IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)


def build_model(name: str, num_classes: int):
    if name == "ResNet18":
        model = models.resnet18(weights=None)
        model.fc = nn.Linear(model.fc.in_features, num_classes)
    elif name == "MobileNetV2":
        model = models.mobilenet_v2(weights=None)
        model.classifier[1] = nn.Linear(model.classifier[1].in_features, num_classes)
    else:
        raise ValueError(f"Unknown architecture: {name}")
    return model


def load_model(name: str):
    if name not in MODEL_NAMES:
        raise ValueError(f"Invalid model: {name}")
    file = CHECKPOINT_DIR / f"{name}_best.pt"
    if file.exists():
        source = file
    else:
        chunks = sorted((CHECKPOINT_DIR / "chunks").glob(f"{name}_best.pt.part*"))
        if not chunks:
            raise FileNotFoundError(f"No full checkpoint or binary chunks for: {name}")
        stream = io.BytesIO()
        digest = hashlib.sha256()
        for chunk in chunks:
            data = chunk.read_bytes()
            digest.update(data)
            stream.write(data)
        if digest.hexdigest() != EXPECTED_SHA256[name]:
            raise ValueError(f"Checkpoint chunks failed SHA-256 verification for: {name}")
        stream.seek(0)
        source = stream
    # Model files must come from trusted training. weights_only avoids arbitrary pickle objects.
    checkpoint = torch.load(source, map_location="cpu", weights_only=True)
    assert checkpoint["model_name"] == name, "Checkpoint model mismatch"
    classes = checkpoint["class_names"]
    image_size = int(checkpoint["image_size"])
    assert len(classes) == 10 and image_size == 160, "Checkpoint metadata mismatch"
    model = build_model(name, len(classes))
    model.load_state_dict(checkpoint["model_state"], strict=True)
    model.eval()
    return model, classes, image_size


def prepare_image(image: Image.Image, image_size: int):
    # Same inference/evaluation transform as notebook: resize, ToTensor, ImageNet norm.
    image = ImageOps.exif_transpose(image).convert("RGB")
    tf = transforms.Compose([
        transforms.Resize((image_size, image_size)),
        transforms.ToTensor(),
        transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
    ])
    return tf(image).unsqueeze(0)


@torch.inference_mode()
def predict(model, classes, image_size, image: Image.Image):
    tensor = prepare_image(image, image_size)
    probabilities = torch.softmax(model(tensor), dim=1)[0].cpu().tolist()
    ordering = sorted(range(len(classes)), key=lambda i: probabilities[i], reverse=True)
    return {
        "predicted_class": classes[ordering[0]],
        "confidence": float(probabilities[ordering[0]]),
        "probabilities": {classes[i]: float(probabilities[i]) for i in ordering},
    }
