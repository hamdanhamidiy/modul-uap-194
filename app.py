"""EuroSAT — antarmuka inferensi dua model untuk UAP Machine Learning 2026."""
from __future__ import annotations
import hashlib
import html
import io
import json
from pathlib import Path

import pandas as pd
import streamlit as st
from PIL import Image, ImageOps, UnidentifiedImageError
from inference import MODEL_NAMES, load_model, predict

ROOT = Path(__file__).resolve().parent
RESULTS = ROOT / "results"
ASSETS = ROOT / "assets"

st.set_page_config(
    page_title="EuroSAT Studio — Klasifikasi Lahan",
    page_icon="🛰️",
    layout="wide",
    initial_sidebar_state="collapsed",
)

st.markdown("""
<style>
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
:root {--ink:#182331;--muted:#68768a;--line:#e3e8ef;--blue:#3158dc;--bg:#f7f8fa}
html,body,.stApp,[class*="css"] {font-family:'DM Sans',sans-serif;}
.stApp {background:var(--bg);color:var(--ink);}
.block-container {max-width:1180px;padding-top:1.5rem;padding-bottom:3rem;}
header[data-testid="stHeader"] {background:transparent;}
#MainMenu,footer {visibility:hidden;}
h1,h2,h3,h4 {font-family:'Plus Jakarta Sans',sans-serif!important;letter-spacing:-.043em!important;color:var(--ink);}
h1 {font-size:clamp(1.8rem,4vw,2.75rem)!important;font-weight:800!important;line-height:1.16!important;}
h2 {font-size:1.5rem!important;}
h3 {font-size:1.1rem!important;}
p {color:#516175;}
.brandbar {display:flex;align-items:center;justify-content:space-between;padding:7px 0 15px;border-bottom:1px solid var(--line);margin-bottom:27px;gap:12px;}
.brand {font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;letter-spacing:-.05em;font-size:17px;color:#132238;}
.brand .square {display:inline-block;background:#3158dc;color:white;font-size:15px;border-radius:7px;padding:4px 8px;margin-right:7px;letter-spacing:0;}
.brandmeta {font-size:11px;color:#738198;text-transform:uppercase;letter-spacing:.13em;font-weight:700;}
.lead {font-size:15px;line-height:1.65;color:#66758a;max-width:720px;margin:-4px 0 20px;}
.mini {text-transform:uppercase;letter-spacing:.16em;font-size:11px;font-weight:800;color:#617493;margin-bottom:9px;}
.panel-label {font-family:'Plus Jakarta Sans',sans-serif;font-weight:750;color:#17253a;font-size:16px;margin:0 0 3px;letter-spacing:-.03em;}
.panel-note {font-size:12px;color:#7a8798;margin-bottom:14px;}
.result {border:1px solid #e4e9f1;background:white;border-radius:15px;padding:17px 20px;margin-bottom:13px;}
.resulthead {display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:11px;}
.resultname {font-weight:800;letter-spacing:-.02em;font-family:'Plus Jakarta Sans',sans-serif;color:#1e2c41;font-size:13px;}
.pill {font-size:10px;font-weight:750;letter-spacing:.03em;padding:5px 9px;border-radius:99px;background:#edf2ff;color:#3158dc;white-space:nowrap;}
.classname {font-family:'Plus Jakarta Sans',sans-serif;font-size:25px;font-weight:800;color:#17253a;letter-spacing:-.052em;margin:3px 0;}
.classdesc {font-size:12px;color:#738198;margin:2px 0 13px;}
.confidence {font-size:12px;color:#68768a;margin:1px 0 4px;}
.metricwrap {padding:17px 19px;border:1px solid var(--line);border-radius:14px;background:white;}
.metriclabel {font-size:11px;color:#738198;font-weight:700;letter-spacing:.05em;text-transform:uppercase;}
.metricvalue {font-size:27px;color:#17253a;font-weight:800;letter-spacing:-.06em;font-family:'Plus Jakarta Sans',sans-serif;margin:6px 0 1px;}
.metricfoot {font-size:11px;color:#8b96a6;}
.agree {font-size:12px;color:#256447;background:#edf8f2;padding:11px 13px;border-radius:10px;border:1px solid #d7eddf;margin:5px 0 15px;}
.disagree {font-size:12px;color:#8d5b25;background:#fff8ea;padding:11px 13px;border-radius:10px;border:1px solid #f1e4c6;margin:5px 0 15px;}
.empty {border:1px dashed #ccd6e4;border-radius:15px;padding:30px 24px;text-align:center;color:#7a899a;background:#fcfdff;margin-bottom:15px;}
.empty strong {display:block;font-family:'Plus Jakarta Sans',sans-serif;color:#304159;font-size:15px;margin-bottom:6px;}
div[data-testid="stVerticalBlockBorderWrapper"] {border-color:var(--line)!important;border-radius:16px!important;background:white!important;}
div[data-testid="stTabs"] [data-baseweb="tab-list"] {gap:20px;border-bottom:1px solid var(--line);}
button[data-baseweb="tab"] {font-weight:700;font-size:13px;padding-left:4px;padding-right:4px;}
div[data-testid="stFileUploader"] {border-radius:12px;}
.stButton>button[kind="primary"] {border:0;background:var(--blue);font-weight:700;border-radius:10px;padding:10px 16px;}
.stButton>button[kind="primary"]:hover {background:#2448c5;}
.stButton>button[kind="secondary"],div[data-testid="stDownloadButton"] button {border-radius:10px;}
.smallfooter {margin-top:25px;padding-top:13px;border-top:1px solid var(--line);font-size:11px;color:#8d98a8;}
[data-testid="stImage"] img {border-radius:12px;}
@media(max-width:650px){.block-container{padding:1rem 1rem 2rem;}.brandmeta{display:none;}.metricvalue{font-size:23px;}.classname{font-size:23px;}}
</style>
""", unsafe_allow_html=True)

@st.cache_data(show_spinner=False)
def metadata() -> dict:
    return json.loads((RESULTS / "run_metadata.json").read_text(encoding="utf-8"))

@st.cache_resource(show_spinner="Memuat model...")
def checkpoint(name: str):
    return load_model(name)

meta = metadata()
metrics = {r["model"]: r for r in meta["results"]}
classes_id = {
    "AnnualCrop":"Pertanian semusim", "Forest":"Hutan",
    "HerbaceousVegetation":"Vegetasi herba", "Highway":"Jalan raya",
    "Industrial":"Kawasan industri", "Pasture":"Padang rumput",
    "PermanentCrop":"Pertanian tahunan", "Residential":"Permukiman",
    "River":"Sungai", "SeaLake":"Laut / danau",
}


def safe(s: str) -> str:
    return html.escape(str(s), quote=True)


def model_result(name: str, output: dict):
    guess = output["predicted_class"]
    top = list(output["probabilities"].items())[:3]
    st.markdown(f"""<div class="result">
        <div class="resulthead"><div class="resultname">{safe(name)}</div><div class="pill">Hasil prediksi</div></div>
        <div class="classname">{safe(guess)}</div>
        <div class="classdesc">{safe(classes_id.get(guess, guess))}</div>
        <div class="confidence">Keyakinan model · <b>{output['confidence']*100:.1f}%</b></div>
    </div>""", unsafe_allow_html=True)
    st.progress(min(max(float(output["confidence"]), 0.), 1.))
    with st.expander(f"3 probabilitas tertinggi · {name}", expanded=False):
        for label, prob in top:
            a,b=st.columns([3,1],vertical_alignment="center")
            a.write(f"{classes_id.get(label,label)}")
            b.caption(f"{prob*100:.1f}%")
            st.progress(min(max(float(prob),0.),1.))

st.markdown('''<div class="brandbar"><div class="brand"><span class="square">E</span> EuroSAT Studio</div>
<div class="brandmeta">UAP Machine Learning · 2026</div></div>''', unsafe_allow_html=True)
st.markdown('<div class="mini">Satellite image classification</div>',unsafe_allow_html=True)
st.title("Klasifikasi tutupan lahan.")
st.markdown('<div class="lead">Unggah citra satelit atau pilih contoh EuroSAT. Dua model akan menganalisis gambar yang sama dan menampilkan hasilnya berdampingan.</div>',unsafe_allow_html=True)

tab_predict, tab_eval = st.tabs(["Klasifikasi", "Evaluasi model"])
with tab_predict:
    left, right = st.columns([0.92, 1.08], gap="large")
    with left:
        with st.container(border=True):
            st.markdown('<div class="panel-label">Gambar masukan</div><div class="panel-note">Citra JPG atau PNG. Disarankan menggunakan citra satelit.</div>', unsafe_allow_html=True)
            choice = st.radio("Sumber gambar", ["Unggah", "Contoh EuroSAT"], horizontal=True, label_visibility="collapsed")
            image = None
            label_asli = None
            if choice == "Unggah":
                user_file = st.file_uploader("Unggah gambar", type=["jpg","jpeg","png"], help="Maksimum 12 MB",label_visibility="collapsed")
                if user_file is not None:
                    try:
                        blob = user_file.getvalue()
                        if len(blob) > 12*1024*1024: raise ValueError("Ukuran gambar melebihi 12 MB.")
                        with Image.open(io.BytesIO(blob)) as inp:
                            image = ImageOps.exif_transpose(inp).convert("RGB")
                    except (UnidentifiedImageError, OSError,ValueError) as e:
                        st.error(f"Berkas gambar tidak valid: {e}")
            else:
                options = {"Hutan":("Forest_241.jpg","Forest"),"Permukiman":("Residential_2870.jpg","Residential"),"Laut / Danau":("SeaLake_95.jpg","SeaLake")}
                selected = st.selectbox("Contoh data",list(options))
                filename,label_asli=options[selected]
                with Image.open(ASSETS / filename) as inp: image=inp.convert("RGB")
            if image is not None:
                st.image(image,use_container_width=True)
                st.caption(f"{image.width} × {image.height} px"+(f" · Label data contoh: {label_asli}" if label_asli else ""))
            else:
                st.markdown('<div class="empty"><strong>Belum ada gambar</strong>Tambahkan citra untuk memulai.</div>', unsafe_allow_html=True)
            fingerprint=hashlib.sha256(image.tobytes()).hexdigest() if image is not None else None
            start=st.button("Analisis gambar",type="primary",use_container_width=True,disabled=(image is None))
    with right:
        st.markdown('<div class="panel-label">Hasil klasifikasi</div><div class="panel-note">Dua model · Satu gambar · Sepuluh kelas</div>', unsafe_allow_html=True)
        if start and image is not None:
            predictions={}
            for name in MODEL_NAMES:
                try:
                    net, labels, size=checkpoint(name)
                    predictions[name]=predict(net,labels,size,image)
                except Exception as e:
                    st.error(f"Model {name} gagal diproses: {e}")
            if predictions:
                st.session_state["predictions"]=predictions
                st.session_state["fingerprint"]=fingerprint
        if fingerprint and st.session_state.get("fingerprint")==fingerprint and st.session_state.get("predictions"):
            predictions=st.session_state["predictions"]
            if len(predictions)==2:
                results=list(predictions.values())
                same=results[0]["predicted_class"]==results[1]["predicted_class"]
                msg=("Kedua model menghasilkan kelas yang sama." if same else "Kedua model menghasilkan kelas yang berbeda. Tinjau probabilitasnya.")
                st.markdown(f'<div class="{"agree" if same else "disagree"}">{safe(msg)}</div>',unsafe_allow_html=True)
            for name in MODEL_NAMES:
                if name in predictions:model_result(name,predictions[name])
            with st.expander("Unduh hasil prediksi",expanded=False):
                record={"image_source":choice,"predictions":predictions,"disclaimer":"Probabilitas softmax bukan akurasi dan belum terkalibrasi."}
                st.download_button("Unduh JSON",data=json.dumps(record,ensure_ascii=False,indent=2),file_name="eurosat_prediction.json",mime="application/json",use_container_width=True)
            st.caption("Probabilitas softmax bukan nilai akurasi. Prediksi di luar citra satelit EuroSAT mungkin kurang andal.")
        else:
            st.markdown('<div class="empty"><strong>Hasil akan muncul di sini</strong>Pilih gambar lalu tekan <b>Analisis gambar</b>.</div>',unsafe_allow_html=True)

with tab_eval:
    st.markdown("### Hasil pengujian")
    st.caption("Evaluasi pada 4.050 citra test yang sama, terpisah dari training dan validation.")
    left,right=st.columns(2,gap="medium")
    for column,name in zip((left,right),MODEL_NAMES):
        r=metrics[name]
        with column:
            st.markdown(f'''<div class="metricwrap"><div class="metriclabel">{safe(name)}</div>
              <div class="metricvalue">{r['test_accuracy']*100:.2f}%</div>
              <div class="metricfoot">Test accuracy · Macro-F1 {r['test_macro_f1']*100:.2f}%</div></div>''',unsafe_allow_html=True)
    st.write("")
    data=pd.DataFrame([{"Model":n,"Accuracy":metrics[n]["test_accuracy"]*100,"Macro-F1":metrics[n]["test_macro_f1"]*100} for n in MODEL_NAMES])
    st.bar_chart(data.set_index("Model"),height=270,y_label="Persen (%)",stack=False)
    st.caption("ResNet-18 unggul tipis pada eksperimen ini. Perbedaan tersebut belum diuji signifikansinya.")
    with st.expander("Metrik lengkap & kurva training"):
        table=pd.DataFrame([{
            "Model":n,"Accuracy (%)":round(metrics[n]["test_accuracy"]*100,2),
            "Precision (%)":round(metrics[n]["test_macro_precision"]*100,2),
            "Recall (%)":round(metrics[n]["test_macro_recall"]*100,2),
            "Macro-F1 (%)":round(metrics[n]["test_macro_f1"]*100,2),
        } for n in MODEL_NAMES])
        st.dataframe(table,hide_index=True,use_container_width=True)
        a,b=st.columns(2)
        for col,n in zip((a,b),MODEL_NAMES):
            with col:
                st.markdown(f"**{n}**")
                st.image(str(RESULTS/f"{n}_training_curves.png"),use_container_width=True)
        st.download_button("Unduh perbandingan CSV",data=(RESULTS/"model_comparison.csv").read_bytes(),file_name="model_comparison.csv",mime="text/csv")
    with st.expander("Confusion matrix"):
        a,b=st.columns(2)
        for col,n in zip((a,b),MODEL_NAMES):
            with col:
                st.markdown(f"**{n}**")
                st.image(str(RESULTS/f"{n}_confusion_matrix.png"),use_container_width=True)
    with st.expander("Dataset dan metodologi"):
        st.write("EuroSAT RGB · 27.000 citra · 10 kelas · Split stratified 70% train, 15% validation, 15% test (seed 42).")
        st.write("ImageNet pretrained; 3 epoch classifier + 5 epoch fine-tuning; augmentasi online hanya pada train. Evaluasi menggunakan input RGB 160 × 160 dengan normalisasi ImageNet. Checkpoint terbaik dipilih berdasarkan Macro-F1 validation.")
        st.caption("Audit hash SHA-256 mencatat tidak ada duplikat identik, tetapi kemiripan spasial antarcitra belum diaudit. Dataset sumber: EuroSAT (Helber et al.).")
        st.markdown("[Sumber EuroSAT](https://github.com/phelber/EuroSAT) · [Torchvision](https://docs.pytorch.org/vision/main/generated/torchvision.datasets.EuroSAT.html)")

st.markdown('<div class="smallfooter">EUROSAT STUDIO · UAP 2026 · ResNet-18 & MobileNetV2 · PyTorch</div>',unsafe_allow_html=True)
