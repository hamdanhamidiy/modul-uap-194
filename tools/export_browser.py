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
# Sampel demo: satu citra subset uji untuk tiap kelas, ditambah dua petak yang membuat kedua model berbeda pendapat.
SAMPLES = [
    ('annualcrop','AnnualCrop_1401.jpg','Pertanian semusim','kelas'),
    ('forest','Forest_529.jpg','Hutan','kelas'),
    ('herbaceousvegetation','HerbaceousVegetation_691.jpg','Vegetasi herba','kelas'),
    ('highway','Highway_777.jpg','Jalan raya','kelas'),
    ('industrial','Industrial_2042.jpg','Kawasan industri','kelas'),
    ('pasture','Pasture_1772.jpg','Padang rumput','kelas'),
    ('permanentcrop','PermanentCrop_2430.jpg','Pertanian tahunan','kelas'),
    ('residential','Residential_1764.jpg','Permukiman','kelas'),
    ('river','River_1710.jpg','Sungai','kelas'),
    ('sealake','SeaLake_2767.jpg','Laut / danau','kelas'),
    ('river-sulit','River_1763.jpg','Sungai','sulit'),
    ('highway-sulit','Highway_92.jpg','Jalan raya','sulit'),
]
manifest = {r['path'].rsplit('/',1)[-1]: r for r in rows('split_manifest_seed42.csv')}
test_rows = {name: rows(f'{name}_test_predictions.csv') for name in inference.MODEL_NAMES}
reference = {name: {r['path'].rsplit('/',1)[-1]: dict(predicted_class=r['prediction'],confidence=float(r['confidence'])) for r in data} for name,data in test_rows.items()}
samples = []
for id, filename, label, group in SAMPLES:
    src = ROOT/'assets/samples'/filename
    entry = manifest[filename]
    assert entry['split']=='test' and entry['sha256']==hashlib.sha256(src.read_bytes()).hexdigest(), filename
    shutil.copy2(src, OUT/filename)
    with Image.open(src) as image: w,h=image.size
    samples.append(dict(id=id, filename=filename,label=label,class_name=filename.split('_')[0],split='test',group=group,reference={name:reference[name][filename] for name in inference.MODEL_NAMES},accessible_name=f'Contoh EuroSAT: {label}',url=f'/eurosat/{filename}',width=w,height=h,size_bytes=src.stat().st_size,mime_type='image/jpeg'))
# Prediksi untuk seluruh citra uji dalam bentuk ringkas: satu digit kelas per citra, urutan sama untuk kedua model.
# Keyakinan dibulatkan ke bawah, supaya jumlah citra di bawah ambang persen bulat sama dengan yang dihitung dari CSV.
first = test_rows[inference.MODEL_NAMES[0]]
assert all([r['path'] for r in first]==[r['path'] for r in data] for data in test_rows.values())
digits = lambda data,key: ''.join(str(classes.index(r[key])) for r in data)
(OUT/'predictions.json').write_text(json.dumps(dict(
    classes=classes,
    ids=[int(r['path'].rsplit('_',1)[-1].split('.')[0]) for r in first],
    actual=digits(first,'actual_class'),
    models={name: dict(predicted=digits(data,'prediction'),confidence=[int(float(r['confidence'])*1000) for r in data]) for name,data in test_rows.items()},
),separators=(',',':')),encoding='utf-8')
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
class WithCam(torch.nn.Module):
    """Keluaran kedua `cam` berisi Grad-CAM (sebelum ReLU) untuk setiap kelas.

    Kedua arsitektur berakhir dengan rata-rata global lalu satu lapisan linear, jadi gradien logit
    kelas c terhadap peta fitur terakhir selalu W[c]/(H*W). Hasilnya sama dengan Grad-CAM autograd.
    """
    def __init__(self, name, model):
        super().__init__()
        self.features = torch.nn.Sequential(*list(model.children())[:-2]) if name=='ResNet18' else model.features
        self.head = model.fc if name=='ResNet18' else model.classifier[1]
    def forward(self, x):
        f = self.features(x)
        logits = self.head(f.mean((2,3)))
        cam = torch.nn.functional.conv2d(f, self.head.weight[:,:,None,None])/(f.shape[2]*f.shape[3])
        return logits, cam
def autograd_cam(name, model, x, index):
    """Grad-CAM acuan sesuai Selvaraju dkk.: bobot = rata-rata gradien pada lapisan konvolusi terakhir."""
    kept = {}
    layer = model.layer4 if name=='ResNet18' else model.features[-1]
    hook = layer.register_forward_hook(lambda module, args, output: kept.update(f=output))
    try:
        logits = model(x.clone().requires_grad_(True))
        grad = torch.autograd.grad(logits[0,index], kept['f'])[0]
    finally:
        hook.remove()
    return (grad.mean((2,3),keepdim=True)*kept['f']).sum(1)[0].detach().numpy()
report={}
for name in inference.MODEL_NAMES:
    model, labels, size=inference.load_model(name)
    assert list(labels)==classes and size==metadata['image_size']
    path=OUT/f'{name}.onnx'
    torch.onnx.export(WithCam(name,model).eval(), torch.zeros(1,3,size,size), str(path), input_names=['image'],output_names=['logits','cam'],opset_version=17,dynamo=False)
    onnx.checker.check_model(str(path))
    opts=ort.SessionOptions(); opts.intra_op_num_threads=1; opts.inter_op_num_threads=1
    session=ort.InferenceSession(str(path),sess_options=opts,providers=['CPUExecutionProvider'])
    cases=[]
    for sample in samples:
        with Image.open(OUT/sample['filename']) as image:
            x=inference.prepare_image(image,size)
        with torch.inference_mode(): a=torch.softmax(model(x),dim=1).numpy()[0]
        b,cam=(v[0] for v in session.run(['logits','cam'],{'image':x.numpy()})); b=np.exp(b-b.max()); b/=b.sum()
        diff=float(np.max(np.abs(a-b)))
        assert a.argmax()==b.argmax() and diff<1e-4, (name,sample['id'],diff)
        cam_diff=max(float(np.max(np.abs(autograd_cam(name,model,x,i)-cam[i]))) for i in range(len(classes)))
        assert cam_diff<1e-3, (name,sample['id'],'grad-cam',cam_diff)
        cases.append(dict(sample=sample['id'],predicted_class=classes[int(a.argmax())],max_probability_difference=diff,max_grad_cam_difference=cam_diff,reference_probabilities=a.tolist()))
    report[name]=dict(sha256=hashlib.sha256(path.read_bytes()).hexdigest(),size_bytes=path.stat().st_size,cases=cases)
    print(name, report[name]['size_bytes'], 'parity passed', [(x['sample'],x['predicted_class'],x['max_probability_difference'],x['max_grad_cam_difference']) for x in cases],flush=True)
    del model,session
write('manifest.json',dict(classes=classes,image_size=metadata['image_size'],models=report))
