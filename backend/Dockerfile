FROM python:3.12-alpine3.24@sha256:c5ba3deef00c7758561a0f03c26f44f10589263d40e732b8748e0d1f38f6dd89
RUN apk add --no-cache --upgrade busybox=1.37.0-r35 busybox-binsh=1.37.0-r35 ssl_client=1.37.0-r35 \
    krb5-libs=1.22.5-r0 sqlite-libs=3.54.1-r1 zlib=1.4-r0
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY runtime.txt .
# This immutable application never installs packages at runtime.
RUN python -m pip install --no-cache-dir --upgrade pip==26.3.1 && \
    python -m pip install --no-cache-dir --only-binary=:all: -r runtime.txt && \
    python -m pip check && python -m pip uninstall -y pip && \
    rm -rf /usr/local/lib/python3.12/ensurepip
COPY app/ app/
RUN python app/synthetic.py /app/synthetic.json && mkdir /app/data && chown 10001:10001 /app/data
USER 10001:10001
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=4s --start-period=10s --retries=3 \
    CMD ["python","-c","import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/v1/ready', timeout=3)"]
CMD ["uvicorn","app.main:app","--host","0.0.0.0","--port","8000","--no-proxy-headers","--no-access-log","--limit-concurrency","24","--timeout-keep-alive","5"]
