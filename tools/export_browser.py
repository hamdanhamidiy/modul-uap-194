"""Export existing trained checkpoints and immutable evaluation assets for browser inference."""
from pathlib import Path
import sys, shutil, json, csv, hashlib
import numpy as np
import torch
import onnx
import onnxruntime as ort
from PIL import Image
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import inference
OUT = ROOT / 'web/public/eurosat'
OUT.mkdir(parents=True, exist_ok=True)
torch.set_num_threads(1)
metadata = json.loads((ROOT/'results/run_metadata.json').read_text())
classes = metadata['class_names']
def write(name, data):
    (OUT/name).write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
def rows(name):
    with (ROOT/'results'/name).open(newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))
samples = []
for id, filename, label in [
    ('forest','Forest_241.jpg','Hutan'),
    ('residential','Residential_2870.jpg','Permukiman'),
    ('sealake','SeaLake_95.jpg','Laut / danau'),
]:
    src = ROOT/'assets'/filename
    shutil.copy2(src, OUT/filename)
    with Image.open(src) as image: w,h=image.size
    samples.append(dict(id=id, filename=filename,label=label,accessible_name=f'Contoh EuroSAT: {label}',url=f'/eurosat/{filename}',width=w,height=h,size_bytes=src.stat().st_size,mime_type='image/jpeg'))
write('samples.json',samples)
models=[]; per_class={}; history={}; charts=[]
for row in rows('model_comparison.csv'):
    models.append({k: v if k=='model' else float(v) for k,v in row.items()})
for name in inference.MODEL_NAMES:
    per_class[name]=[dict(class_name=r[''],precision=float(r['precision']),recall=float(r['recall']),f1_score=float(r['f1-score']),support=int(float(r['support']))) for r in rows(f'{name}_classification_report.csv') if r[''] in classes]
    history[name]=[{k:v if k in ('stage','model') else int(v) if k=='epoch' else float(v) for k,v in r.items()} for r in rows(f'{name}_history.csv')]
    for kind,title in [('training_curves','Kurva training dan validasi'),('confusion_matrix','Confusion matrix')]:
        file=f'{name}_{kind}.png'
        shutil.copy2(ROOT/'results'/file,OUT/file)
        charts.append(dict(id=f'{name}_{kind}',model=name,kind=kind,title=f'{title} {name}',alt=f'{title} {name} pada eksperimen EuroSAT',url=f'/eurosat/{file}'))
shutil.copy2(ROOT/'results/model_comparison.csv',OUT/'model_comparison.csv')
write('metrics.json',dict(**{k:metadata[k] for k in ('title','dataset','dataset_count','seed','image_size','class_names','split_counts')},unit='proportion',sources=['results/model_comparison.csv','results/run_metadata.json','results/ResNet18_classification_report.csv','results/MobileNetV2_classification_report.csv'],protocol={k:metadata[k] for k in ('batch_size','epochs_head','epochs_fine','optimizer','pretraining','augmentation','selection','evaluation')},models=models,per_class=per_class,history=history,charts=charts,csv_download_url='/eurosat/model_comparison.csv'))
report={}
for name in inference.MODEL_NAMES:
    model, labels, size=inference.load_model(name)
    assert list(labels)==classes and size==metadata['image_size']
    path=OUT/f'{name}.onnx'
    torch.onnx.export(model, torch.zeros(1,3,size,size), str(path), input_names=['image'],output_names=['logits'],opset_version=17,dynamo=False)
    onnx.checker.check_model(str(path))
    opts=ort.SessionOptions(); opts.intra_op_num_threads=1; opts.inter_op_num_threads=1
    session=ort.InferenceSession(str(path),sess_options=opts,providers=['CPUExecutionProvider'])
    cases=[]
    for sample in samples:
        with Image.open(OUT/sample['filename']) as image:
            x=inference.prepare_image(image,size)
        with torch.inference_mode(): a=torch.softmax(model(x),dim=1).numpy()[0]
        b=session.run(['logits'],{'image':x.numpy()})[0][0]; b=np.exp(b-b.max()); b/=b.sum()
        diff=float(np.max(np.abs(a-b)))
        assert a.argmax()==b.argmax() and diff<1e-4, (name,sample['id'],diff)
        cases.append(dict(sample=sample['id'],predicted_class=classes[int(a.argmax())],max_probability_difference=diff,reference_probabilities=a.tolist()))
    report[name]=dict(sha256=hashlib.sha256(path.read_bytes()).hexdigest(),size_bytes=path.stat().st_size,cases=cases)
    print(name, report[name]['size_bytes'], 'parity passed', [(x['sample'],x['predicted_class'],x['max_probability_difference']) for x in cases],flush=True)
    del model,session
write('manifest.json',dict(classes=classes,image_size=metadata['image_size'],models=report))
