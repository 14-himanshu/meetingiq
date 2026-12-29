FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y \
    ffmpeg \
    git \
    libsndfile1 \
    && rm -rf /var/lib/apt/lists/*

RUN pip install --no-cache-dir torch==2.1.0 torchaudio==2.1.0 --index-url https://download.pytorch.org/whl/cpu
RUN pip install --no-cache-dir whisperx==3.1.1

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Pre-cache WhisperX VAD weights (whisperx 3.1.1's S3 URL is deprecated)
RUN python -c "import hashlib, os, urllib.request; dest='/root/.cache/torch/whisperx-vad-segmentation.bin'; os.makedirs(os.path.dirname(dest), exist_ok=True); urllib.request.urlretrieve('https://github.com/m-bain/whisperX/raw/main/whisperx/assets/pytorch_model.bin', dest); assert hashlib.sha256(open(dest,'rb').read()).hexdigest()=='0b5b3216d60a2d32fc086b47ea8c67589aaeb26b7e07fcbe620d6d0b83e209ea'"

COPY . .

EXPOSE 8000

CMD ["sh", "-c", "alembic upgrade head && uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
