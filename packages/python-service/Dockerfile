FROM python:3.12-slim

WORKDIR /app

RUN apt-get -yqq update && \
  apt-get install -yq --no-install-recommends dumb-init ca-certificates && \
  rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

ENV PYTHONUNBUFFERED=1
ENV APP_ENV=production
ENV HOST=0.0.0.0
ENV PORT=5182

EXPOSE 5182
ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5182", "--ws", "none"]
