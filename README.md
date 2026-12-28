# EuroSAT Studio · UAP Machine Learning 2026

**Perbandingan ResNet-18 dan MobileNetV2 untuk klasifikasi tutupan lahan pada citra satelit EuroSAT RGB**

Ahmad Hamdan Hamidiy · 202310370311194 · Informatika, Universitas Muhammadiyah Malang

[Repositori GitHub](https://github.com/hamdanhamidiy/modul-uap-194) · **[Buka demo di Vercel](https://eurosat-studio.vercel.app/)** · [Notebook eksperimen](notebooks/EuroSAT_ResNet18_MobileNetV2_Training.ipynb) · [Hasil pengujian](results/model_comparison.csv) · [Instalasi](#instalasi-lokal) · [Deployment](#deployment-vercel)

## Latar belakang dan tujuan

Citra satelit membantu mengenali tutupan lahan. Pada potongan citra kecil, dua objek berbeda dapat memiliki pola serupa, misalnya sungai dan jalan raya yang sama-sama memanjang. Proyek ini membandingkan dua arsitektur CNN pada pembagian data yang sama, menelusuri kesalahan per kelas, dan menyediakan demo untuk menguji kedua model pada satu citra.

### Cara mencoba

1. Buka [Klasifikasi](https://eurosat-studio.vercel.app/#klasifikasi). Pilih salah satu dari 12 petak data uji: satu untuk setiap kelas, ditambah dua petak sulit yang membuat kedua model berbeda pendapat. Bisa juga menggunakan satu berkas JPG atau PNG hingga 5 MB.
2. Klik **Analisis citra**. Pada penggunaan pertama, browser mengunduh sekitar 54 MB bobot model serta komponen WebAssembly, dan kemajuannya tampil per model. Setelah itu, sampel yang dipilih langsung dianalisis.
3. Bandingkan kelas teratas, probabilitas, dan kesesuaiannya dengan label asli. Lihat **Grad-CAM** di bawahnya untuk mengetahui area citra yang mendukung jawaban setiap model. Buka **Lihat semua kelas** atau **Unduh hasil JSON**.
4. Buka [Evaluasi](https://eurosat-studio.vercel.app/#evaluasi) untuk melihat peta 4.050 tebakan, analisis kesalahan, matriks kekeliruan, skor per kelas, kurva pelatihan, protokol, serta CSV hasil eksperimen.

> Setiap model memberi satu prediksi untuk keseluruhan citra. Foto pemandangan dan blok kelas di halaman adalah ilustrasi, bukan data EuroSAT dan bukan hasil prediksi. Skor *softmax* menunjukkan probabilitas keluaran model untuk satu masukan. Akurasi uji dihitung dari seluruh data uji.

## Dataset dan pembagian data

[EuroSAT RGB — Helber dkk.](https://github.com/phelber/EuroSAT) berisi **27.000 citra RGB berukuran 64 × 64 piksel** dalam 10 kelas. Notebook mengunduh data melalui [Torchvision EuroSAT](https://docs.pytorch.org/vision/main/generated/torchvision.datasets.EuroSAT.html). Repositori menyimpan [12 sampel dari subset uji](assets/samples/) dan [manifest pembagian data](results/split_manifest_seed42.csv) berisi jalur, label, SHA-256, dan subset setiap citra.

Kelas sesuai urutan keluaran model adalah `AnnualCrop`, `Forest`, `HerbaceousVegetation`, `Highway`, `Industrial`, `Pasture`, `PermanentCrop`, `Residential`, `River`, dan `SeaLake`.

| Subset | Citra | Proporsi | Fungsi |
|---|---:|---:|---|
| Latih | 18.900 | 70% | Memperbarui bobot |
| Validasi | 4.050 | 15% | Memilih checkpoint berdasarkan Macro-F1 |
| Uji | 4.050 | 15% | Membandingkan kedua checkpoint terpilih |

Pembagian terstratifikasi menggunakan seed 42 untuk menjaga proporsi kelas. Citra diubah menjadi 160 × 160 piksel dan dinormalisasi dengan statistik ImageNet. Pembalikan, rotasi, dan perubahan warna diterapkan secara *online* hanya saat pelatihan. Jumlah citra asli tetap 27.000.

## Model dan prosedur eksperimen

Kedua model menggunakan bobot awal ImageNet-1K V1 dan lapisan keluaran 10 kelas.

| Model | Karakteristik | Parameter yang dilatih saat fine-tuning |
|---|---|---|
| ResNet-18 | Koneksi residual meneruskan informasi melewati blok konvolusi. | Klasifikator `fc` dan blok `layer4` |
| MobileNetV2 | Blok *inverted residual* dan konvolusi *depthwise* mengurangi kebutuhan komputasi. | `classifier` dan empat blok terakhir `features` |

Tahap pertama melatih klasifikator selama 3 epoch dengan *learning rate* 0,001. Tahap kedua membuka sebagian lapisan akhir selama 5 epoch dengan *learning rate* 0,0001. Keduanya memakai AdamW, *weight decay* 0,0001, ukuran batch 64, dan *cross-entropy loss*.

Untuk mengulang eksperimen, jalankan [notebook](notebooks/EuroSAT_ResNet18_MobileNetV2_Training.ipynb) secara berurutan di lingkungan Python. Penggunaan GPU disarankan untuk mempercepat pelatihan. Periksa direktori data dan keluaran sebelum menjalankan sel pelatihan. Bandingkan pembagian data dan versi lingkungan dengan [metadata eksperimen](results/run_metadata.json). Demo dapat dijalankan langsung menggunakan bobot yang tersedia.

## Hasil dan analisis

Hasil berikut berasal dari evaluasi checkpoint **PyTorch** pada 4.050 citra uji yang sama. Metrik makro memberi bobot setara kepada setiap kelas.

| Model | Benar | Akurasi | Macro-Precision | Macro-Recall | Macro-F1 |
|---|---:|---:|---:|---:|---:|
| ResNet-18 | 3.898 | **96,25%** | **96,29%** | **95,98%** | **96,11%** |
| MobileNetV2 | 3.883 | 95,88% | 95,83% | 95,69% | 95,74% |

ResNet-18 menghasilkan **15 prediksi benar lebih banyak**. Selisih akurasi sebesar 0,37 poin persentase dan Macro-F1 sebesar 0,36 poin persentase dihitung dari [nilai sebelum pembulatan](results/model_comparison.csv).

### Analisis kesalahan

Dari 4.050 citra uji, **246 salah ditebak oleh sedikitnya satu model**. Versi ringkasnya ada di [web](https://eurosat-studio.vercel.app/#analisis-kesalahan), perhitungannya di bagian 10 [notebook](notebooks/EuroSAT_ResNet18_MobileNetV2_Training.ipynb), dan daftar citranya di [error_analysis.csv](results/error_analysis.csv).

| Yang salah | Citra |
|---|---:|
| Hanya ResNet-18 | 79 |
| Hanya MobileNetV2 | 94 |
| Keduanya | 73 (56 dengan jawaban salah yang sama) |

Uji McNemar eksak memberi **p = 0,29**. Selisih 15 citra masih bisa muncul karena kebetulan, jadi ResNet-18 belum terbukti lebih unggul dari MobileNetV2.

| Pasangan yang tertukar (dua arah) | ResNet-18 | MobileNetV2 | Dugaan penyebab |
|---|---:|---:|---|
| Jalan raya ↔ sungai | 14 | 28 | Sungai lurus dengan tepi terang mirip jalan. Beberapa petak memuat keduanya. |
| Pertanian semusim ↔ tahunan | 23 | 17 | Sama-sama petak bersudut. Barisan pohon nyaris tidak terlihat pada 10 m per piksel. |
| Vegetasi herba ↔ pertanian tahunan | 11 | 15 | Kebun di lahan kering bertekstur seperti semak. |
| Hutan ↔ vegetasi herba | 10 | 13 | Citra gelap dan hampir tanpa tekstur. |
| Kawasan industri ↔ permukiman | 15 | 7 | Bangunan sedang dan rapat bercampur dengan rumah. |
| Pertanian semusim ↔ padang rumput | 10 | 10 | Tanaman yang sedang hijau tampak seperti rumput. |

**Keyakinan.** Jika jawaban dengan keyakinan di bawah 90% diperiksa manusia, pemeriksaan 337 citra (8%) menangkap 110 dari 152 kesalahan ResNet-18, dan 565 citra (14%) menangkap 124 dari 167 kesalahan MobileNetV2. Sisanya, 42 dan 43 kesalahan, lolos karena keyakinannya 90% ke atas.

**Saran perbaikan.** Memakai kanal inframerah dari EuroSAT 13 kanal, citra beberapa musim, dan label ganda untuk petak campuran. Penyebab di tabel adalah dugaan dari pengamatan citra yang salah, dan saran ini belum diuji.

Dua arah kesalahan yang paling membedakan kedua model:

- **Sungai → jalan raya.** Dari 375 citra sungai, ResNet-18 salah mengklasifikasikan 8 sebagai jalan raya (2,13%), sedangkan MobileNetV2 melakukan kesalahan yang sama pada 22 citra (5,87%).
- **Pertanian semusim → pertanian tahunan.** Dari 450 citra pertanian semusim, kesalahan ini terjadi 20 kali pada ResNet-18 dan 10 kali pada MobileNetV2. Pilihan model dapat bergantung pada kelas yang diprioritaskan.

Pengujian memakai satu seed. Hasil ini belum menunjukkan kemampuan generalisasi pada wilayah atau sensor lain. Pengujian kesesuaian ekspor ONNX mencakup dua belas sampel per model. Evaluasi penuh 4.050 citra melalui browser belum dilakukan.

| Artefak | ResNet-18 | MobileNetV2 |
|---|---|---|
| Riwayat per epoch | [CSV](results/ResNet18_history.csv) | [CSV](results/MobileNetV2_history.csv) |
| Kurva pelatihan | [PNG](results/ResNet18_training_curves.png) | [PNG](results/MobileNetV2_training_curves.png) |
| Confusion matrix | [PNG](results/ResNet18_confusion_matrix.png) | [PNG](results/MobileNetV2_confusion_matrix.png) |
| Laporan per kelas | [CSV](results/ResNet18_classification_report.csv) | [CSV](results/MobileNetV2_classification_report.csv) |
| Prediksi per citra | [CSV](results/ResNet18_test_predictions.csv) | [CSV](results/MobileNetV2_test_predictions.csv) |

## Penjelasan prediksi dengan Grad-CAM

Setelah analisis, demo menampilkan [Grad-CAM](https://arxiv.org/abs/1610.02391) kedua model di atas citra yang sama. Merah menandai area yang paling mendukung kelas, biru yang paling sedikit. Bila jawaban kedua model atau label asli berbeda, peta dapat dihitung untuk kelas lain, misalnya sungai dan jalan raya pada petak sulit.

- **Lapisan target.** `layer4` pada ResNet-18 dan blok terakhir `features` pada MobileNetV2, keduanya menghasilkan peta 5 × 5.
- **Perhitungan.** Kedua model berakhir dengan rata-rata global dan satu lapisan linear. Gradien logit kelas *c* terhadap peta fitur karena itu selalu sama dengan bobot linear kelas *c* dibagi jumlah sel. Peta dihitung di dalam model ONNX, lalu nilai negatif dihapus dan hasilnya diperbesar secara bilinear di browser.
- **Pemeriksaan.** Saat build, peta ONNX dibandingkan dengan Grad-CAM autograd PyTorch untuk 10 kelas pada 12 sampel. Build gagal jika selisihnya mencapai 0,001.
- **Batasan.** Peta 5 × 5 hanya menunjukkan lokasi secara kasar. Warna diskalakan per peta, sehingga intensitasnya tidak dapat dibandingkan antarmodel. Grad-CAM menunjukkan area yang mendukung skor, bukan bukti bahwa jawabannya benar.

## Arsitektur aplikasi

**Demo publik menggunakan Next.js di Vercel dan ONNX Runtime Web di browser.** Pengguna tidak perlu menjalankan FastAPI, Streamlit, atau server lokal untuk menggunakan demo.

| Tahap | Proses |
|---|---|
| Pelatihan | Notebook menghasilkan checkpoint PyTorch, prediksi uji, dan metrik. |
| Build | [Skrip persiapan](web/scripts/prepare-browser.sh) menjalankan [eksportir Python](tools/export_browser.py), membaca bobot dari [potongan checkpoint](models/chunks/), mengekspor ONNX FP32, memeriksa SHA-256 dan prediksi sampel, meringkas prediksi seluruh citra uji, dan menyiapkan aset web. |
| Distribusi | Vercel menyajikan aplikasi Next.js, model, sampel, data evaluasi, serta berkas runtime. |
| Analisis | [Kode browser](web/lib/browser-inference.ts) melakukan praproses RGB, inferensi kedua model dengan WebAssembly, dan perhitungan probabilitas pada perangkat pengguna. Citra masukan tidak dikirim ke server inferensi. |

[Modul data web](web/lib/api.ts) mengambil sampel dan metrik dari `/eurosat/` lalu memanggil `predictInBrowser()`. Variabel `NEXT_PUBLIC_API_BASE_URL` tidak diperlukan. Menetapkannya saja tidak mengalihkan inferensi ke FastAPI.

## Instalasi lokal

Gunakan Linux atau WSL dengan Git, Node.js dan npm, shell POSIX, serta Python 3.12 dengan modul `venv`. Siapkan koneksi internet untuk instalasi dependensi.

```bash
git clone https://github.com/hamdanhamidiy/modul-uap-194.git
cd modul-uap-194/web
npm ci
npm run build
npm start
```

Buka [localhost:3000](http://localhost:3000). Perintah `npm run build` otomatis menjalankan `prebuild` untuk menyiapkan model dan aset. Untuk pengembangan, hentikan server produksi lalu jalankan `npm run dev`. Pada salinan baru, jalankan `npm run prebuild` sebelum `npm run dev` jika belum pernah melakukan build.

## Deployment Vercel

1. Impor repositori GitHub ini dan pilih cabang produksi `main`.
2. Gunakan preset **Next.js**, **Root Directory** `web`, dan **Build Command** `npm run build`.
3. Izinkan akses ke berkas di luar direktori `web`. Proses ekspor membutuhkan `tools/`, `inference.py`, `models/chunks/`, `assets/`, dan `results/` dari akar repositori.
4. Pastikan lingkungan build menyediakan `python3.12`. Biarkan `EUROSAT_LOCAL_EXPORT` tidak disetel agar skrip menyiapkan lingkungan ekspor sendiri.
5. Setelah deployment siap, jalankan analisis sampel dan periksa tab evaluasi. Jika aset hilang, periksa log `prebuild` serta ketersediaan `/eurosat/metrics.json` dan runtime di `/ort/`.

### Layanan Python opsional

[FastAPI](api/main.py) menyediakan inferensi PyTorch CPU secara terpisah. Untuk menjalankannya dengan Docker, gunakan direktori akar repositori yang memuat [Dockerfile](Dockerfile).

```bash
docker build -t eurosat-api .
docker run --rm -p 7860:7860 eurosat-api
```

Periksa [kesehatan API](http://localhost:7860/api/health) dan [dokumentasi endpoint](http://localhost:7860/docs). Container menjalankan Uvicorn pada port `PORT` dengan nilai bawaan 7860. Jika dibutuhkan sebagai layanan mandiri, gunakan akar repositori sebagai konteks build Docker. Demo Vercel tetap berjalan tanpa layanan ini.

Untuk menjalankan [Streamlit](app.py) sebagai alternatif lokal, jalankan perintah berikut dari akar repositori dalam lingkungan Python terpisah.

```bash
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

## Tampilan dan aset visual

Halaman dibuka dari orbit. Saat digulir, kamera turun menembus awan sampai 300 meter di atas simpang jalan raya, lalu gambar direkam menjadi piksel dan satu petak 64 × 64 piksel ditegaskan. Di galeri kelas, garis pindai menurunkan foto udara menjadi piksel 10 meter, lalu menggantinya dengan petak EuroSAT dari kelas yang sama. Tiga aturan menjaga tampilannya konsisten:

- Warna jenuh hanya dipakai untuk sepuluh kelas dan skala Grad-CAM. Antarmuka lainnya netral.
- Huruf piksel hanya dipakai untuk hal yang dihasilkan satelit atau model.
- Gerak menunjukkan perubahan ketinggian, resolusi, urutan data, atau hasil. Pengunjung yang mematikan animasi atau memakai perangkat tanpa WebGL2 mendapat versi diam.

| Bagian | Berkas |
|---|---|
| Warna, huruf, tombol | [globals.css](web/app/globals.css) |
| Adegan pembuka (satu shader WebGL2) | [orbit/](web/components/orbit/) |
| Kursor bidik dan transisi petak | [motion/](web/components/motion/) |
| Altimeter (tombol naik dan turun) | [Altimeter.tsx](web/components/navigation/Altimeter.tsx) |
| Pembuka lama (Three.js), tidak dipakai lagi | [ascent/](web/components/ascent/) |
| Adu tebak melawan kedua model | [Duel.tsx](web/components/story/Duel.tsx) |
| Uji ketahanan (awan, resolusi, cahaya, putaran) | [StressTest.tsx](web/components/classifier/StressTest.tsx) |
| Peta Malang | [explore/](web/components/explore/) |
| Analisis kesalahan | [ErrorAnalysis.tsx](web/components/evaluation/ErrorAnalysis.tsx) |
| Peta tebakan dan grafik | [evaluation/](web/components/evaluation/) |
| Sumber diorama (Blender) | [tools/diorama/](tools/diorama/) |

Foto pembuka di `web/public/orbit` berasal dari Unsplash (Lisensi Unsplash): `bumi` dengan ID 1446776811953-b23d57bd21aa dan `jalan` dengan ID 1465447142348-e9952c393450.

Foto kelas di `web/public/foto` adalah foto udara tegak lurus dari [LINZ Data Service](https://data.linz.govt.nz/) (Toitū Te Whenua Land Information New Zealand dan pemerintah daerah terkait, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Setiap foto dipotong 640 × 640 m, sama luasnya dengan satu petak EuroSAT, lalu dicerahkan dan dipertajam. Berkas `-64` adalah foto yang sama pada 10 m per piksel. Lokasinya di Selandia Baru, jadi berbeda dengan petak EuroSAT yang menggantikannya.

| Kelas | Koleksi di `s3://nz-imagery` | Titik tengah (lintang, bujur) |
|---|---|---|
| AnnualCrop | canterbury_2020-2021_0.2m | -43.7973, 171.5109 |
| Forest | hawkes-bay_2021-2022_0.3m | -39.2425, 176.7469 |
| HerbaceousVegetation | canterbury_2020-2021_0.2m | -43.5447, 171.3429 |
| Highway | waikato_2021-2023_0.3m | -37.355, 175.0838 |
| Industrial | waikato_2021-2023_0.3m | -37.7391, 175.2272 |
| Pasture | waikato_2021-2023_0.3m | -37.9552, 175.3425 |
| PermanentCrop | marlborough_2021-2022_0.25m | -41.5214, 173.8493 |
| Residential | waikato_2021-2023_0.3m | -37.7645, 175.2915 |
| River | manawatu-whanganui_2021-2022_0.3m | -40.348, 175.4462 |
| SeaLake | waikato_2021-2023_0.3m | -38.7601, 176.0728 |

Citra di bagian analisis kesalahan (`web/public/salah`) adalah 12 citra uji EuroSAT asli, empat untuk tiap pasangan kelas yang paling sering tertukar, dari [arsip Zenodo](https://zenodo.org/records/7711810). [error_images.py](tools/error_images.py) mengambilnya dan mencocokkan SHA-256 setiap citra dengan manifest.

Peta di bagian "Sekarang coba di Malang" memakai data Copernicus Sentinel 2021 dan 2026 yang diolah: adegan `S2C_49MFM_20260718_0_L2A` (18 Juli 2026) dan `S2A_49MFM_20210724_0_L2A` (24 Juli 2021). Keduanya mencakup wilayah yang sama, 1536 × 1024 piksel pada 10 m per piksel, dengan penyesuaian warna yang sama agar mendekati EuroSAT. Jawaban kedua model untuk 384 petaknya dihitung sebelumnya dengan model ONNX yang sama dan disimpan di `web/public/malang/`. Petak ini tidak memiliki label asli, jadi hasilnya bukan ukuran akurasi.

Sepuluh blok kelas dan papan pembuka lama adalah ilustrasi orisinal yang dimodelkan lewat skrip Python dan dirender dengan Blender. Untuk membuatnya ulang, gunakan Python 3.13:

```bash
python -m pip install bpy==5.3.1 cairocffi numpy pillow
cd tools/diorama
python render_tiles.py                 # web/public/tiles
python bake_board.py /tmp/papan        # cahaya dan permukaan papan pembuka
python pack_board.py /tmp/papan        # web/public/diorama
```

Huruf yang dipakai adalah turunan [Mona Sans](https://github.com/github/mona-sans) dan [Handjet](https://github.com/rosettatype/Handjet) dengan lisensi SIL OFL 1.1. Berkas lisensinya ada di [web/app/fonts/](web/app/fonts/).

## Pemeliharaan hasil

Jika checkpoint atau data uji berubah, perbarui [hasil eksperimen](results/) dan jalankan build ulang. Jalankan juga `tools/error_images.py` supaya citra di analisis kesalahan ikut berganti. Matriks, peta tebakan, dan jawaban pembanding pada sampel dihitung dari kedua CSV prediksi saat build, jadi tidak ada angka yang perlu disalin manual ke kode web. Daftar sampel diatur di `SAMPLES` pada [export_browser.py](tools/export_browser.py).
