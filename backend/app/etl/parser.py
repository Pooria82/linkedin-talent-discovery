"""
Multi-format profile data importer supporting TXT, CSV, JSON, and JSONL formats.

Documentation references:
- Python CSV Module: https://docs.python.org/3/library/csv.html
- Python JSON Module: https://docs.python.org/3/library/json.html
"""

import csv
import io
import json
import logging
import re
import time
from dataclasses import dataclass
from enum import Enum
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union

logger = logging.getLogger(__name__)


class FormatType(str, Enum):
    """Supported file and data formats."""

    TXT = "txt"
    CSV = "csv"
    JSON = "json"
    JSONL = "jsonl"
    UNKNOWN = "unknown"


@dataclass
class ParseMetrics:
    """Execution metrics for a parsing operation."""

    record_count: int
    duration_ms: float
    detected_format: FormatType
    total_bytes: int


class MultiFormatParser:
    """Intelligent multi-format importer with automated format sniffing and error recovery."""

    # Regex patterns for broken line markers produced by upstream grep/concatenation tools
    WINDOWS_PATH_PREFIX_PATTERN = re.compile(r"^[A-Za-z]:\\[^\n:]+\.csv\(\d+\):\s*")
    WINDOWS_PATH_NEWLINE_PATTERN = re.compile(r"\r?\n[A-Za-z]:\\[^\n:]+\.csv\(\d+\):\s*")

    def __init__(self, default_chunk_size: int = 8192) -> None:
        self.default_chunk_size = default_chunk_size

    def detect_format(self, content: str, filename: Optional[str] = None) -> FormatType:
        """
        Detect the data format using structural heuristics and file extension fallback.

        Args:
            content: Raw text content sample or complete content.
            filename: Optional original filename.

        Returns:
            Detected FormatType.
        """
        stripped = content.lstrip("\ufeff \t\r\n")
        if not stripped:
            if filename:
                return self._detect_from_extension(filename)
            return FormatType.UNKNOWN

        # 1. JSON Array detection
        if stripped.startswith("["):
            return FormatType.JSON

        # 2. JSON Object or JSONL detection
        if stripped.startswith("{"):
            first_line = stripped.split("\n", 1)[0].strip()
            try:
                json.loads(first_line)
                # If first line alone is valid JSON and ends with '}', could be JSONL or pretty-printed JSON
                if len(stripped.splitlines()) > 1 and not stripped.endswith("}"):
                    return FormatType.JSONL
                return FormatType.JSON
            except json.JSONDecodeError:
                try:
                    json.loads(content)
                    return FormatType.JSON
                except json.JSONDecodeError:
                    pass

        # 3. TXT format with Windows path prefix artifacts
        if self.WINDOWS_PATH_PREFIX_PATTERN.search(stripped) or self.WINDOWS_PATH_NEWLINE_PATTERN.search(
            stripped
        ):
            return FormatType.TXT

        # 4. Fallback based on extension
        if filename:
            ext_format = self._detect_from_extension(filename)
            if ext_format != FormatType.UNKNOWN:
                return ext_format

        # 5. Delimiter sniffing for CSV
        sample = stripped[:10240]
        try:
            sniffer = csv.Sniffer()
            dialect = sniffer.sniff(sample, delimiters=",\t;|")
            if dialect.delimiter:
                return FormatType.CSV
        except csv.Error:
            pass

        # Default heuristic based on commas and newlines
        if "," in stripped and "\n" in stripped:
            return FormatType.CSV

        return FormatType.TXT

    def _detect_from_extension(self, filename: str) -> FormatType:
        """Map file extension to FormatType."""
        ext = Path(filename).suffix.lower()
        if ext == ".csv":
            return FormatType.CSV
        if ext == ".json":
            return FormatType.JSON
        if ext == ".jsonl" or ext == ".ndjson":
            return FormatType.JSONL
        if ext == ".txt":
            return FormatType.TXT
        return FormatType.UNKNOWN

    def clean_txt_content(self, raw_text: str) -> str:
        """
        Clean broken lines and remove upstream file path prefixes from raw TXT exports.

        Args:
            raw_text: Raw uncleaned text.

        Returns:
            Normalized CSV-compatible text string.
        """
        lines = raw_text.splitlines()
        if not lines:
            return raw_text

        # Check if prefix exists predominantly at the start of lines (e.g. standard grep output)
        prefixed_count = sum(1 for line in lines[:10] if self.WINDOWS_PATH_PREFIX_PATTERN.match(line))

        if prefixed_count > 1:
            # Case A: Every line (or almost every line) has the prefix
            cleaned = self.WINDOWS_PATH_PREFIX_PATTERN.sub("", raw_text)
            cleaned = re.sub(r"(?m)^[A-Za-z]:\\[^\n:]+\.csv\(\d+\):\s*", "", cleaned)
        else:
            # Case B: Only continuation lines have the prefix (like 300 user linkedin.txt)
            cleaned = self.WINDOWS_PATH_NEWLINE_PATTERN.sub(" ", raw_text)
            cleaned = self.WINDOWS_PATH_PREFIX_PATTERN.sub("", cleaned)

        return cleaned

    def parse_txt(self, content: str, delimiter: str = ",") -> List[Dict[str, Any]]:
        """
        Parse raw TXT content containing CSV formatted profile records with broken line repair.

        Args:
            content: Raw text content.
            delimiter: Column delimiter (default: comma).

        Returns:
            List of raw record dictionaries keyed by header names.
        """
        cleaned_text = self.clean_txt_content(content)
        return self._parse_delimited_stream(io.StringIO(cleaned_text), delimiter=delimiter)

    def parse_csv(
        self,
        content: str,
        delimiter: Optional[str] = None,
        quotechar: str = '"',
        escapechar: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """
        Parse standard RFC 4180 CSV content with optional delimiter sniffing.

        Args:
            content: CSV text content.
            delimiter: Optional explicit delimiter.
            quotechar: Character used to quote fields.
            escapechar: Character used to escape quote characters.

        Returns:
            List of raw record dictionaries.
        """
        content_clean = content.lstrip("\ufeff")
        stream = io.StringIO(content_clean)

        if not delimiter:
            sample = content_clean[:10240]
            try:
                sniffer = csv.Sniffer()
                dialect = sniffer.sniff(sample, delimiters=",\t;|")
                delimiter = dialect.delimiter
            except csv.Error:
                delimiter = ","

        return self._parse_delimited_stream(
            stream,
            delimiter=delimiter,
            quotechar=quotechar,
            escapechar=escapechar,
        )

    def _parse_delimited_stream(
        self,
        stream: io.StringIO,
        delimiter: str = ",",
        quotechar: str = '"',
        escapechar: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """
        Stream parser for delimited text with robust handling of irregular row lengths
        and automatic stitching of split lines.
        """
        reader_kwargs: Dict[str, Any] = {
            "delimiter": delimiter,
            "quotechar": quotechar,
            "skipinitialspace": True,
        }
        if escapechar:
            reader_kwargs["escapechar"] = escapechar

        reader = csv.reader(stream, **reader_kwargs)
        try:
            header = next(reader)
        except StopIteration:
            return []

        # Strip whitespace and quotes from header column names
        header = [col.strip().strip('"') for col in header]
        expected_cols = len(header)
        rows: List[Dict[str, Any]] = []
        pending_row: Optional[List[str]] = None

        for row in reader:
            if not row or (len(row) == 1 and not row[0].strip()):
                continue

            # If we had a previous incomplete row, attempt stitching
            if pending_row is not None:
                effective_pending = (
                    pending_row[:-1] if (pending_row and pending_row[-1] == "") else pending_row
                )
                if len(effective_pending) + len(row) >= expected_cols:
                    combined = effective_pending + row
                    rows.append(dict(zip(header, combined[:expected_cols])))
                    pending_row = None
                    continue
                else:
                    pending_row = effective_pending + row
                    continue

            current_len = len(row)
            if current_len == expected_cols:
                rows.append(dict(zip(header, row)))
            elif current_len > expected_cols:
                # Truncate excess fields caused by unescaped inline commas
                rows.append(dict(zip(header, row[:expected_cols])))
            else:
                # Incomplete row - buffer for stitching with subsequent line
                pending_row = row

        # Flush any trailing pending row
        if pending_row is not None:
            padded = pending_row + [""] * (expected_cols - len(pending_row))
            rows.append(dict(zip(header, padded)))

        return rows

    def parse_json(self, content: str) -> List[Dict[str, Any]]:
        """
        Parse JSON array, JSON object with wrapper key, or JSON Lines (NDJSON).

        Args:
            content: Raw JSON or JSONL text string.

        Returns:
            List of profile record dictionaries.
        """
        stripped = content.lstrip("\ufeff \t\r\n")

        # Handle direct JSON array or object
        if stripped.startswith("[") or stripped.startswith("{"):
            try:
                parsed = json.loads(stripped)
                if isinstance(parsed, list):
                    return [item for item in parsed if isinstance(item, dict)]
                if isinstance(parsed, dict):
                    # Check common container keys
                    for key in ["profiles", "data", "results", "items", "records"]:
                        if key in parsed and isinstance(parsed[key], list):
                            return [item for item in parsed[key] if isinstance(item, dict)]
                    # Single object fallback
                    return [parsed]
            except json.JSONDecodeError:
                pass

        # Fallback to line-by-line JSONL parsing
        records: List[Dict[str, Any]] = []
        for line in content.splitlines():
            line_str = line.strip()
            if not line_str:
                continue
            try:
                item = json.loads(line_str)
                if isinstance(item, dict):
                    records.append(item)
            except json.JSONDecodeError:
                logger.warning("Skipped invalid JSONL record")
                continue

        return records

    def parse(
        self,
        source: Union[str, bytes, Path, io.StringIO, io.BytesIO],
        format_hint: Optional[Union[FormatType, str]] = None,
        filename: Optional[str] = None,
    ) -> Tuple[List[Dict[str, Any]], ParseMetrics]:
        """
        Unified parser entry point supporting paths, strings, and byte streams.

        Args:
            source: Path to file, string content, or stream.
            format_hint: Optional format override (txt, csv, json, jsonl).
            filename: Optional filename for format sniffing.

        Returns:
            Tuple containing list of raw row dictionaries and ParseMetrics.
        """
        start_time = time.perf_counter()

        # Resolve raw content and total bytes
        if isinstance(source, (str, Path)) and (isinstance(source, Path) or Path(source).exists()):
            file_path = Path(source)
            filename = filename or file_path.name
            raw_bytes = file_path.read_bytes()
            total_bytes = len(raw_bytes)
            content = self._decode_bytes(raw_bytes)
        elif isinstance(source, bytes):
            total_bytes = len(source)
            content = self._decode_bytes(source)
        elif isinstance(source, io.BytesIO):
            raw_bytes = source.getvalue()
            total_bytes = len(raw_bytes)
            content = self._decode_bytes(raw_bytes)
        elif isinstance(source, io.StringIO):
            content = source.getvalue()
            total_bytes = len(content.encode("utf-8"))
        else:
            content = str(source)
            total_bytes = len(content.encode("utf-8"))

        # Determine target format
        resolved_format: FormatType
        if format_hint:
            if isinstance(format_hint, FormatType):
                resolved_format = format_hint
            else:
                resolved_format = FormatType(str(format_hint).lower())
        else:
            resolved_format = self.detect_format(content, filename=filename)

        # Parse based on detected format
        records: List[Dict[str, Any]]
        if resolved_format == FormatType.TXT:
            records = self.parse_txt(content)
        elif resolved_format == FormatType.CSV:
            records = self.parse_csv(content)
        elif resolved_format in (FormatType.JSON, FormatType.JSONL):
            records = self.parse_json(content)
        else:
            # Fallback to CSV if unknown
            records = self.parse_csv(content)

        duration_ms = (time.perf_counter() - start_time) * 1000.0

        metrics = ParseMetrics(
            record_count=len(records),
            duration_ms=round(duration_ms, 2),
            detected_format=resolved_format,
            total_bytes=total_bytes,
        )

        logger.info(
            "Parsed %d records from %s in %.2f ms (%d bytes)",
            metrics.record_count,
            metrics.detected_format.value,
            metrics.duration_ms,
            metrics.total_bytes,
        )

        return records, metrics

    @staticmethod
    def _decode_bytes(data: bytes) -> str:
        """Safely decode bytes with utf-8, utf-8-sig, and latin-1 fallback."""
        try:
            return data.decode("utf-8")
        except UnicodeDecodeError:
            try:
                return data.decode("utf-8-sig")
            except UnicodeDecodeError:
                return data.decode("latin-1", errors="replace")
