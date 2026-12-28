"""
Data ingestion and real-time indexing endpoint.

Exposes:
- POST /api/v1/ingest: Upload dataset file (TXT, CSV, JSON, JSONL), sanitize, and dual-index immediately.

Documentation references:
- FastAPI File Uploads: https://fastapi.tiangolo.com/tutorial/request-files/
"""

import csv
import io
import json
import logging
import os
import time
from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.core.config import settings
from app.etl.parser import MultiFormatParser
from app.etl.sanitizer import ProfileSanitizer
from app.models.profile import (
    IngestDualStats,
    IngestEngineStats,
    IngestResponse,
)
from app.services.search.strategy import search_manager

logger = logging.getLogger(__name__)

router = APIRouter()

MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024  # 15 MB boundary limit
ALLOWED_EXTENSIONS = {".txt", ".csv", ".json", ".jsonl"}


@router.post(
    "/ingest",
    response_model=IngestResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Ingest Dataset File",
    description=(
        "Upload raw candidate profile dataset (supporting TXT, CSV, JSON, and JSONL formats), "
        "execute automated schema normalization and text sanitization, and perform synchronous dual-indexing "
        "into Elasticsearch and SQLite database."
    ),
    responses={
        201: {
            "description": "Dataset successfully parsed, sanitized, and indexed into search engines.",
        },
        400: {
            "description": "File is empty or corrupted and could not be parsed.",
        },
        413: {
            "description": "Uploaded file exceeds maximum allowed size limit (15 MB).",
        },
        415: {
            "description": "Unsupported media format (only .txt, .csv, .json, and .jsonl are supported).",
        },
        422: {
            "description": "Parsed records could not be normalized into valid canonical profile schemas.",
        },
    },
)
async def ingest_dataset(
    file: UploadFile = File(..., description="Uploaded profile dataset file"),
    format: Optional[str] = Form(None, description="Optional format override (txt, csv, json, jsonl)"),
) -> IngestResponse:
    """Ingest, sanitize, and synchronously index profiles from uploaded file."""
    start_time = time.perf_counter()
    filename = file.filename or "uploaded_file"
    _, ext = os.path.splitext(filename.lower())

    if file.content_type and file.content_type.split(";")[0].lower() not in {
        "application/json",
        "application/jsonl",
        "application/x-ndjson",
        "application/octet-stream",
        "text/csv",
        "text/plain",
        "application/vnd.ms-excel",
    }:
        raise HTTPException(415, "Choose a text or JSON dataset.")
    if ext not in ALLOWED_EXTENSIONS or (format and "." + format.lower() not in ALLOWED_EXTENSIONS):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file format. Allowed formats: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )

    # Stream read with size enforcement (prevent unbounded memory consumption / DoS)
    buffer = io.BytesIO()
    total_bytes = 0
    chunk_size = 64 * 1024  # 64 KB

    while chunk := await file.read(chunk_size):
        total_bytes += len(chunk)
        if total_bytes > MAX_FILE_SIZE_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"File exceeds maximum allowed size limit of {MAX_FILE_SIZE_BYTES // (1024 * 1024)} MB.",
            )
        buffer.write(chunk)

    if total_bytes == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file is empty.",
        )

    buffer.seek(0)
    raw_content = buffer.getvalue()

    # Step 1: Parse multi-format content
    parser = MultiFormatParser()
    try:
        if b"\x00" in raw_content:
            raise ValueError("Binary input")
        kind = (format or ext[1:]).lower()
        if kind in {"json", "jsonl"}:
            lines = raw_content.splitlines() if kind == "jsonl" else [raw_content]
            for line in lines:
                if not line.strip():
                    continue
                value = json.loads(line)
                if isinstance(value, dict) and kind == "json":
                    for key in ("profiles", "data", "results", "items", "records"):
                        if isinstance(value.get(key), list):
                            value = value[key]
                            break
                if isinstance(value, list) and kind == "json":
                    if not all(isinstance(item, dict) for item in value):
                        raise ValueError("Invalid record")
                elif not isinstance(value, dict):
                    raise ValueError("Invalid record")
        raw_records, metrics = parser.parse(
            raw_content,
            format_hint=kind,
            filename=filename,
        )
    except (ValueError, RecursionError, csv.Error):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to parse dataset. Check the format and encoding.",
        )

    if len(raw_records) > 1000:
        raise HTTPException(413, "Maximum 1000 records per import.")
    if not raw_records or not all(
        any(
            row.get(key)
            for key in ("id", "full_name", "first_name", "last_name", "linkedin_id", "linkedin_username")
        )
        for row in raw_records
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not extract any valid profile records from the provided file.",
        )

    # Step 2: Sanitize and normalize records into canonical schema
    sanitizer = ProfileSanitizer()
    profiles = sanitizer.sanitize_profiles(raw_records)

    if not profiles or len(profiles) != len(raw_records):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Parsed records could not be normalized into valid profile schema.",
        )

    # Database mode indexes only the local store.
    sqlite_success, sqlite_failed = search_manager.sqlite_service.index_profiles(profiles)

    if sqlite_failed:
        raise HTTPException(500, "Some profiles could not be indexed.")
    es_success, es_failed = 0, 0 if settings.SEARCH_ENGINE == "database" else len(profiles)
    if settings.SEARCH_ENGINE != "database" and search_manager.elasticsearch_service.is_healthy():
        try:
            es_success, es_failed = search_manager.elasticsearch_service.index_profiles(profiles)
        except Exception as es_err:
            logger.warning("Elasticsearch ingest indexing error: %s", es_err)

    duration_ms = round((time.perf_counter() - start_time) * 1000, 2)

    return IngestResponse(
        status="success",
        filename=filename,
        detectedFormat=metrics.detected_format.value,
        recordsParsed=metrics.record_count,
        recordsSanitized=len(profiles),
        indexed=IngestDualStats(
            sqlite=IngestEngineStats(success=sqlite_success, failed=sqlite_failed),
            elasticsearch=IngestEngineStats(success=es_success, failed=es_failed),
        ),
        durationMs=duration_ms,
        message=f"Successfully ingested and indexed {len(profiles)} profiles.",
    )
