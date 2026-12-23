# EuroSAT Studio — UAP Machine Learning 2026

**Perbandingan ResNet-18 dan MobileNetV2 pada klasifikasi tutupan lahan citra satelit EuroSAT RGB.** Repository ini menyatukan kode eksperimen reproducible, hasil evaluasi aktual, dua checkpoint terlatih, dan web klasifikasi Next.js dengan ONNX Runtime Web serta Streamlit sebagai cadangan.

**Status:** training dan evaluasi kedua model selesai; inferensi kedua checkpoint pada citra contoh berhasil. Frontend publik: https://eurosat-studio.vercel.app/. Versi browser mengekspor checkpoint PyTorch asli ke ONNX pada saat build dan menggunakan WebAssembly untuk inferensi.

## Hasil eksperimen

Dataset EuroSAT RGB: **27.000 citra, 10 kelas**. Split stratified seed 42: **18.900 train**, **4.050 validation**, **4.050 test**. Test set yang sama digunakan untuk kedua model.

| Model | Accuracy (test) | Macro-F1 (test) | Macro-Precision | Macro-Recall |
|---|---:|---:|---:|---:|
| ResNet-18 | **96,25%** | **96,11%** | 96,29% | 95,98% |
| MobileNetV2 | 95,88% | 95,74% | 95,83% | 95,69% |

ResNet-18 unggul sekitar 0,37 poin persentase pada accuracy dan 0,36 poin pada Macro-F1; belum ada uji signifikansi maupun evaluasi lintas seed. Hasil ini khusus untuk eksperimen tersebut, bukan klaim superioritas pada dataset lain. Sumber metrik: `results/model_comparison.csv` dan `results/run_metadata.json`.

## Web AI

- Unggah citra JPG/PNG atau gunakan 3 contoh citra EuroSAT.
- Prediksi **ResNet-18** dan **MobileNetV2** pada satu gambar, dengan probabilitas masing-masing.
- Status kesepakatan kedua model dan rincian 3 probabilitas teratas.
- Evaluasi model, grafik training, confusion matrix, metrik lengkap.
- Unduh hasil prediksi JSON dan metrik CSV.
- UI responsif, desain ringan tanpa elemen visual yang tidak mendukung fungsi.

> Probabilitas softmax adalah output model, bukan akurasi atau ukuran ketidakpastian yang sudah terkalibrasi.

## Struktur repository

```text
.
├── api/                          # Backend FastAPI (inferensi PyTorch CPU & metrik)
│   ├── main.py
│   ├── requirements.txt
│   └── tests/test_api.py
├── web/                          # Frontend EuroSAT Studio (Next.js, Tailwind, GSAP)
│   ├── app/
│   ├── components/
│   ├── lib/
│   ├── package.json
│   └── package-lock.json
├── app.py                        # Web Streamlit (cadangan, tetap dipertahankan)
├── inference.py                  # Load checkpoint, preprocessing, inferensi
├── smoke_test.py                 # Uji inferensi sederhana
├── .env.example                  # Contoh konfigurasi CORS & URL API
├── notebooks/
│   └── EuroSAT_ResNet18_MobileNetV2_Training.ipynb
├── models/
│   └── chunks/                  # Checkpoint asli dipecah jadi bagian berurutan
│       ├── ResNet18_best.pt.part00 ... part18
│       └── MobileNetV2_best.pt.part00 ... part03
├── results/
│   ├── model_comparison.csv
│   ├── run_metadata.json
│   ├── split_manifest_seed42.csv
│   ├── ResNet18_history.csv
│   ├── MobileNetV2_history.csv
│   ├── ResNet18_classification_report.csv
│   ├── MobileNetV2_classification_report.csv
│   ├── ResNet18_test_predictions.csv
│   ├── MobileNetV2_test_predictions.csv
│   ├── ResNet18_training_curves.png
│   ├── MobileNetV2_training_curves.png
│   ├── ResNet18_confusion_matrix.png
│   └── MobileNetV2_confusion_matrix.png
├── assets/                       # 3 contoh citra EuroSAT
├── .streamlit/config.toml
├── requirements.txt
└── README.md
```

**Dataset 27.000 gambar tidak disimpan di GitHub** agar repository ringan; notebook mengunduh langsung dari `torchvision.datasets.EuroSAT` ketika direproduksi. `split_manifest_seed42.csv` menyimpan path relatif dan SHA-256 setiap gambar. Checkpoint asli tetap beridentitas SHA-256 sama. Pada GitHub, bobot disimpan sebagai **potongan biner berurutan** di `models/chunks/` untuk menghindari kegagalan upload file besar; `inference.py` menggabungkannya di memori dan memverifikasi SHA-256 sebelum memuat model. ZIP lokal juga menyertakan dua berkas `.pt` utuh.

## Deployment utama (Vercel + ONNX Runtime Web)

Frontend menggunakan model ONNX FP32 yang diekspor dari checkpoint PyTorch asli saat build. Tidak ada pelatihan ulang, server inferensi, maupun pengiriman gambar pengguna. Model dimuat saat analisis pertama (~54 MB total), kemudian digunakan kembali. Metrik, grafik, CSV dan gambar sampel berasal dari artefak asli. Preprocessing browser memakai RGB, resize bilinear antialias 160×160 dan normalisasi ImageNet. Decoder browser dapat berbeda sedikit dari Pillow.

Pada Vercel gunakan Root Directory `web`, framework Next.js, build command `npm run build` (default), dan izinkan akses file di luar Root Directory. Script prebuild melakukan ekspor serta pemeriksaan tiga citra contoh terhadap PyTorch sebelum build dilanjutkan. Tidak perlu `NEXT_PUBLIC_API_BASE_URL`. Output model, runtime WASM, serta data statis dibuat di `web/public/` dan tidak diduplikasi dalam Git.

Untuk menyiapkan lokal, install dependensi Python CPU dan ONNX yang sama dengan `web/scripts/prepare-browser.sh`, lalu dari folder web jalankan `npm ci`, `EUROSAT_LOCAL_EXPORT=1 npm run build` (Linux/macOS) dan `npm start`. Di Windows PowerShell gunakan `$env:EUROSAT_LOCAL_EXPORT="1"`, jalankan `python ../tools/export_browser.py`, salin `ort-wasm-simd-threaded.mjs` serta `ort-wasm-simd-threaded.wasm` dari node_modules/onnxruntime-web/dist ke public/ort, lalu `npx next build` dan `npm start`. Mode FastAPI dan Streamlit tetap tersedia untuk inferensi PyTorch terpisah.

## Jalankan backend FastAPI (opsional, referensi PyTorch)

Prasyarat: **Python 3.11 atau 3.12** dan **Node.js 20+** (dengan `npm` dan lockfile `web/package-lock.json`). Salin `.env.example` bila ingin menyesuaikan origin CORS atau port API.

### Windows PowerShell

Buka dua terminal di root repository:

```powershell
# Terminal 1 — Backend FastAPI (harus dijalankan dari root agar inference.py dapat diimpor)
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r api\requirements.txt
$env:ALLOWED_ORIGINS="http://localhost:3000,http://127.0.0.1:3000"
uvicorn api.main:app --host 127.0.0.1 --port 8000 --workers 1
```

```powershell
# Terminal 2 — Frontend Next.js
cd web
npm ci
$env:NEXT_PUBLIC_API_BASE_URL="http://127.0.0.1:8000"
npm run build
npm run start
```

### Linux / macOS

```bash
# Terminal 1 — Backend FastAPI (jalankan dari root repository)
python3 -m venv .venv
source .venv/bin/activate
pip install -r api/requirements.txt
ALLOWED_ORIGINS="http://localhost:3000,http://127.0.0.1:3000" \
  uvicorn api.main:app --host 127.0.0.1 --port 8000 --workers 1
```

```bash
# Terminal 2 — Frontend Next.js
cd web
npm ci
NEXT_PUBLIC_API_BASE_URL="http://127.0.0.1:8000" npm run build
NEXT_PUBLIC_API_BASE_URL="http://127.0.0.1:8000" npm run start
```

Buka `http://localhost:3000` di browser.

### Perintah pengujian

```powershell
# Backend: smoke test bawaan + integrasi API & paritas inferensi
.\.venv\Scripts\python.exe smoke_test.py
.\.venv\Scripts\pytest.exe -v api\tests\test_api.py

# Frontend: typecheck, lint, dan production build
cd web
npm run typecheck
npm run lint
npm run build
```

### Penanganan checkpoint yang hilang atau rusak

- Backend memuat `ResNet18` dan `MobileNetV2` sekali saat startup (`lifespan`) melalui `inference.load_model`, dan memverifikasi SHA-256 terhadap `EXPECTED_SHA256` baik untuk berkas penuh `models/<name>_best.pt` maupun potongan `models/chunks/<name>_best.pt.part*` di memori tanpa menulis bobot gabungan ke disk.
- Bila salah satu atau kedua checkpoint hilang atau gagal verifikasi SHA-256, backend **tidak** mengisi prediksi buatan: `GET /api/health` dan `POST /api/predict` mengembalikan HTTP `503`, sedangkan `GET /api/metrics` dan `GET /api/metrics.csv` tetap tersedia untuk meninjau hasil evaluasi eksperimen.
- Untuk memulihkan checkpoint, pastikan seluruh potongan `models/chunks/ResNet18_best.pt.part00..part18` dan `MobileNetV2_best.pt.part00..part03` utuh dari repository (atau berkas `.pt` asli dari arsip eksperimen lokal).

## Jalankan versi Streamlit (cadangan)

Gunakan Python 3.11 atau 3.12 dan jalankan di root repository:

```bash
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
python smoke_test.py
streamlit run app.py
```

## Reproduksi training

Buka `notebooks/EuroSAT_ResNet18_MobileNetV2_Training.ipynb` pada Google Colab (GPU T4). Set `SAVE_TO_DRIVE=True`, jalankan semua sel dan tunggu dataset + bobot pretrained selesai diunduh. Notebook disimpan tanpa output tertanam agar ringan; hasil asli eksperimen yang sudah dijalankan tetap disediakan dalam `results/` dan `models/`.

Protokol: 70/15/15 stratified (seed 42), 160×160, batch 64, ImageNet1K pretrained, AdamW, head training 3 epoch + fine-tuning 5 epoch, augmentasi acak hanya untuk training, best checkpoint berdasarkan Macro-F1 validation. Kedua model diuji pada held-out test identik.

**Audit dan keterbatasan:** tidak ditemukan duplikat byte identik dalam dataset (SHA-256), tetapi tidak ada audit kemiripan geografis/spasial antara train dan test. Hanya 1 seed; data dari domain lain bisa menurunkan akurasi.

## Deployment EuroSAT Studio (Vercel + Hugging Face Spaces / Render)

Frontend Next.js (`web/`) cocok di-deploy ke **Vercel**, sedangkan backend FastAPI + PyTorch CPU (`api/` + `Dockerfile`) di-deploy ke layanan container persisten seperti **Hugging Face Spaces (Docker SDK, gratis 16 GB RAM)** atau **Render**:

1. **Deploy Backend FastAPI (`Dockerfile` di root):**
   - Buat Space baru di https://huggingface.co/new-space → pilih **Docker (Blank)** → hubungkan atau push repository ini (root berisi `Dockerfile`, `inference.py`, `api/`, `assets/`, `results/`, `models/chunks/`).
   - Atau di **Render** (`New Web Service` → pilih `Docker` → root repository).
   - Tambahkan environment variable backend:
     - `ALLOWED_ORIGINS=https://<nama-proyek-anda>.vercel.app`
     - (Opsional untuk preview URL Vercel) `ALLOWED_ORIGIN_REGEX=https://.*\.vercel\.app`
   - Verifikasi kesiapan kedua model lewat `GET https://<url-backend>/api/health` (`ready: true`).
2. **Deploy Frontend Next.js (`web/`) di Vercel:**
   - Buka https://vercel.com/new, impor repository `hamdanhamidiy/modul-uap-194`.
   - Atur **Root Directory** ke `web` (Framework Preset: `Next.js`).
   - Tambahkan environment variable:
     - `NEXT_PUBLIC_API_BASE_URL=https://<url-backend>`
   - Klik **Deploy**, lalu uji 3 sampel EuroSAT, unggah citra, dan tab evaluasi pada URL live.

## Deployment Streamlit Community Cloud (cadangan)

1. Pastikan `models/chunks/*.partNN` tersedia lengkap; web merekonstruksi checkpoint secara otomatis. Saat menjalankan dari ZIP lokal, berkas `models/*.pt` utuh dapat dipakai tanpa chunk.
2. Buka https://share.streamlit.io/, pilih repository, branch `main`, file utama `app.py`, dan Python 3.11/3.12.
3. Jalankan deployment, kemudian uji 3 contoh gambar dan fitur upload pada kedua model.
4. Salin URL web ke kolom pengumpulan UAP dan bagian *Live demo* README ini.

**GitHub:** https://github.com/hamdanhamidiy/modul-uap-194

**Live demo:** _Belum tersedia; tambahkan setelah deploy dan pengujian berhasil._

## Dataset dan atribusi

EuroSAT RGB, 27.000 citra. Referensi dataset: [Helber et al. — EuroSAT](https://github.com/phelber/EuroSAT). Implementasi mengambil data melalui [Torchvision EuroSAT](https://docs.pytorch.org/vision/main/generated/torchvision.datasets.EuroSAT.html). Bobot awal ImageNet dari Torchvision; model dilatih ulang pada EuroSAT.

Proyek ini disusun untuk UAP Machine Learning Informatika UMM 2026. Jangan menyatakan web sudah online sebelum link deployment aktual tersedia.
