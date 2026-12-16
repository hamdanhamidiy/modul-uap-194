"""Small, actual checkpoint smoke test; run: python smoke_test.py"""
from PIL import Image
from inference import MODEL_NAMES, load_model, predict
from pathlib import Path

image=Image.open(Path(__file__).parent/'assets'/'Forest_241.jpg').convert('RGB')
for name in MODEL_NAMES:
    model,classes,size=load_model(name)
    out=predict(model,classes,size,image)
    assert abs(sum(out['probabilities'].values())-1.0)<1e-5
    assert out['predicted_class'] in classes
    print(name,'=>',out['predicted_class'],f"({out['confidence']*100:.2f}%)")
print('PASS: both checkpoints loaded and performed real inference.')
