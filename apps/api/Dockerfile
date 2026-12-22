FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /srv/benchmarkwatcher

COPY requirements.txt ./requirements.txt
COPY apps/api/requirements.txt ./apps/api/requirements.txt
RUN pip install --no-cache-dir -r apps/api/requirements.txt

COPY config.py ./
COPY app ./app
COPY scripts ./scripts
COPY apps/api ./apps/api

RUN useradd --create-home --shell /usr/sbin/nologin appuser \
    && mkdir -p /srv/benchmarkwatcher/data /srv/benchmarkwatcher/instance \
    && chown -R appuser:appuser /srv/benchmarkwatcher

USER appuser
EXPOSE 8002

CMD ["uvicorn", "apps.api.main:app", "--host", "0.0.0.0", "--port", "8002", "--workers", "2"]
