# Backend EuroSAT Studio (FastAPI + PyTorch CPU)
# Kompatibel dengan Hugging Face Spaces (Docker SDK, port 7860) maupun Render/Railway ($PORT).
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=7860

WORKDIR /app

# Pasang dependensi API + PyTorch CPU terpisah dari Streamlit
COPY api/requirements.txt ./api/requirements.txt
RUN pip install --upgrade pip && pip install -r api/requirements.txt

# Salin kode inferensi, backend, sampel resmi, hasil evaluasi, dan potongan bobot
COPY inference.py ./inference.py
COPY api ./api
COPY assets ./assets
COPY results ./results
COPY models/chunks ./models/chunks

# Jalankan sebagai user non-root (standar keamanan Hugging Face Spaces UID 1000)
RUN useradd -m -u 1000 appuser && chown -R appuser:appuser /app
USER appuser

EXPOSE 7860

CMD ["sh", "-c", "uvicorn api.main:app --host 0.0.0.0 --port ${PORT:-7860} --workers 1"]
