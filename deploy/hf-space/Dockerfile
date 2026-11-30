# Hugging Face Space (Docker, free CPU): real SIE (sie-server, intfloat/multilingual-e5-small) + the Meen Kheser API.
# The code is cloned from the public repo at build time, so nothing secret lives in the Space or in the repo.
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates curl && rm -rf /var/lib/apt/lists/*
COPY --from=node:20-slim /usr/local/bin/node /usr/local/bin/node
RUN pip install --no-cache-dir torch==2.9.1 --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir sie-server==0.11.3
RUN useradd -m -u 1000 user
USER user
ENV HOME=/home/user HF_HOME=/home/user/.cache/huggingface PATH=/home/user/.local/bin:$PATH
WORKDIR /home/user/app
ARG REPO_REF=main
RUN git clone --depth 1 --branch $REPO_REF https://github.com/mostafa-elafify/meen-kheser.git . \
 && python -c "from huggingface_hub import snapshot_download; snapshot_download('intfloat/multilingual-e5-small')"
ENV PORT=7860 SIE_BASE_URL=http://127.0.0.1:8765 SIE_MODEL=intfloat/multilingual-e5-small
EXPOSE 7860
CMD ["bash", "deploy/hf-space/start.sh"]
