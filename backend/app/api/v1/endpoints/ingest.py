"""
Data ingestion and real-time indexing endpoint.

Exposes:
- POST /api/v1/ingest: Upload dataset file (TXT, CSV, JSON, JSONL), sanitize, and dual-index immediately.

Documentation references:
- FastAPI File Uploads: https://fastapi.tiangolo.com/tutorial/request-files/
"""

import io
import logging
import os
import time
from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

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

    if ext and ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file format '{ext}'. Allowed formats: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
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
        raw_records, metrics = parser.parse(
            raw_content,
            format_hint=format,
            filename=filename,
        )
    except Exception as err:
        logger.error("Failed to parse uploaded dataset: %s", err)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to parse dataset: {str(err)}",
        )

    if not raw_records:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not extract any valid profile records from the provided file.",
        )

    # Step 2: Sanitize and normalize records into canonical schema
    sanitizer = ProfileSanitizer()
    profiles = sanitizer.sanitize_profiles(raw_records)

    if not profiles:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Parsed records could not be normalized into valid profile schema.",
        )

    # Step 3: Synchronous dual-indexing
    sqlite_success, sqlite_failed = search_manager.sqlite_service.index_profiles(profiles)

    es_success, es_failed = 0, len(profiles)
    if search_manager.elasticsearch_service.is_healthy():
        try:
            es_success, es_failed = search_manager.elasticsearch_service.index_profiles(profiles)
        except Exception as es_err:
            logger.warning("Elasticsearch ingest indexing error: %s", es_err)

    duration_ms = round((time.perf_counter() - start_time) * 1000, 2)

    return IngestResponse(
        status="success",
        filename=filename,
        detected_format=metrics.detected_format.value,
        records_parsed=metrics.record_count,
        records_sanitized=len(profiles),
        indexed=IngestDualStats(
            sqlite=IngestEngineStats(success=sqlite_success, failed=sqlite_failed),
            elasticsearch=IngestEngineStats(success=es_success, failed=es_failed),
        ),
        duration_ms=duration_ms,
        message=f"Successfully ingested and indexed {len(profiles)} profiles.",
    )
