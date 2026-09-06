"""
Comprehensive unit test suite for MultiFormatParser (TXT, CSV, JSON, JSONL).

Validates:
- CSV parsing (RFC 4180, delimiters: comma, semicolon, tab, pipe, embedded quotes, multiline fields, ragged rows).
- JSON/JSONL parsing (arrays, wrapper keys, single objects, corrupted lines tolerance, unicode/emojis).
- TXT parsing with broken lines and Windows path prefix repair.
- Format auto-sniffing heuristics and extension fallback.
- Stream sources: bytes, BytesIO, StringIO, str, Path.
- Encodings: UTF-8, UTF-8-BOM (\ufeff), Latin-1 fallback.
- ParseMetrics calculation (record_count, duration_ms, total_bytes, detected_format).
"""

import io
import json
import tempfile
from pathlib import Path

import pytest

from app.etl.parser import FormatType, MultiFormatParser, ParseMetrics


@pytest.fixture
def parser() -> MultiFormatParser:
    return MultiFormatParser()


# ==============================================================================
# 1. Format Detection Unit Tests
# ==============================================================================

class TestFormatDetection:
    def test_detect_json_array(self, parser: MultiFormatParser):
        content = '[{"id": 1, "name": "Alice"}]'
        assert parser.detect_format(content) == FormatType.JSON

    def test_detect_json_wrapper_object(self, parser: MultiFormatParser):
        content = '{"profiles": [{"id": 1}], "meta": {"total": 1}}'
        assert parser.detect_format(content) == FormatType.JSON

    def test_detect_jsonl(self, parser: MultiFormatParser):
        content = '{"id": 1, "name": "Alice"}\n{"id": 2, "name": "Bob"}\n'
        assert parser.detect_format(content) == FormatType.JSONL

    def test_detect_csv_comma(self, parser: MultiFormatParser):
        content = "id,name,role\n1,Alice,Dev\n2,Bob,QA\n"
        assert parser.detect_format(content) == FormatType.CSV

    def test_detect_csv_semicolon(self, parser: MultiFormatParser):
        content = "id;name;role\n1;Alice;Dev\n2;Bob;QA\n"
        assert parser.detect_format(content) == FormatType.CSV

    def test_detect_csv_tab(self, parser: MultiFormatParser):
        content = "id\tname\trole\n1\tAlice\tDev\n2\tBob\tQA\n"
        assert parser.detect_format(content) == FormatType.CSV

    def test_detect_csv_pipe(self, parser: MultiFormatParser):
        content = "id|name|role\n1|Alice|Dev\n2|Bob|QA\n"
        assert parser.detect_format(content) == FormatType.CSV

    def test_detect_txt_with_windows_path_prefix(self, parser: MultiFormatParser):
        content = (
            "C:\\data\\dump.csv(1): id,name,role\n"
            "C:\\data\\dump.csv(2): 1,Alice,Dev\n"
        )
        assert parser.detect_format(content) == FormatType.TXT

    def test_detect_empty_or_whitespace_returns_unknown(self, parser: MultiFormatParser):
        assert parser.detect_format("") == FormatType.UNKNOWN
        assert parser.detect_format("   \n\t  ") == FormatType.UNKNOWN

    def test_detect_fallback_to_extension(self, parser: MultiFormatParser):
        assert parser.detect_format("", filename="export.csv") == FormatType.CSV
        assert parser.detect_format("", filename="data.json") == FormatType.JSON
        assert parser.detect_format("", filename="stream.jsonl") == FormatType.JSONL
        assert parser.detect_format("", filename="stream.ndjson") == FormatType.JSONL
        assert parser.detect_format("", filename="notes.txt") == FormatType.TXT
        assert parser.detect_format("", filename="archive.zip") == FormatType.UNKNOWN


# ==============================================================================
# 2. CSV Parsing Unit Tests
# ==============================================================================

class TestCsvParsing:
    def test_parse_standard_csv(self, parser: MultiFormatParser):
        csv_data = "id,full_name,job_title\n1,Sarah Connor,Architect\n2,John Connor,Lead\n"
        records = parser.parse_csv(csv_data)
        assert len(records) == 2
        assert records[0] == {"id": "1", "full_name": "Sarah Connor", "job_title": "Architect"}
        assert records[1] == {"id": "2", "full_name": "John Connor", "job_title": "Lead"}

    def test_parse_csv_with_quotes_and_commas_inside_quotes(self, parser: MultiFormatParser):
        csv_data = (
            'id,name,summary\n'
            '1,"Smith, Dr. John","Expert in AI, robotics, and cybernetics"\n'
            '2,"Jane Doe","Focus: Cloud, DevOps"\n'
        )
        records = parser.parse_csv(csv_data)
        assert len(records) == 2
        assert records[0]["name"] == "Smith, Dr. John"
        assert records[0]["summary"] == "Expert in AI, robotics, and cybernetics"

    def test_parse_csv_with_escaped_quotes(self, parser: MultiFormatParser):
        csv_data = 'id,title\n1,"Lead ""Chief"" Architect"\n'
        records = parser.parse_csv(csv_data)
        assert len(records) == 1
        assert records[0]["title"] == 'Lead "Chief" Architect'

    def test_parse_csv_multiline_field(self, parser: MultiFormatParser):
        csv_data = (
            'id,name,bio\n'
            '1,Alice,"Line 1\nLine 2\nLine 3"\n'
            '2,Bob,"Single line bio"\n'
        )
        records = parser.parse_csv(csv_data)
        assert len(records) == 2
        assert "Line 1\nLine 2\nLine 3" in records[0]["bio"]
        assert records[1]["name"] == "Bob"

    def test_parse_csv_tab_separated(self, parser: MultiFormatParser):
        tsv_data = "id\tname\tcity\n101\tGrace Hopper\tArlington\n102\tAlan Turing\tLondon\n"
        records = parser.parse_csv(tsv_data)
        assert len(records) == 2
        assert records[0]["name"] == "Grace Hopper"
        assert records[1]["city"] == "London"

    def test_parse_csv_pipe_separated(self, parser: MultiFormatParser):
        pipe_data = "id|name|title\n1|Linus Torvalds|Linux Creator\n"
        records = parser.parse_csv(pipe_data, delimiter="|")
        assert len(records) == 1
        assert records[0]["name"] == "Linus Torvalds"

    def test_parse_csv_with_utf8_bom(self, parser: MultiFormatParser):
        bom_csv = "\ufeffid,name\n1,Alice\n"
        records = parser.parse_csv(bom_csv)
        assert len(records) == 1
        assert "id" in records[0]
        assert records[0]["id"] == "1"

    def test_parse_csv_ragged_rows_too_many_columns(self, parser: MultiFormatParser):
        # Row has extra columns beyond header length: should be truncated gracefully
        csv_data = "id,name\n1,Alice,extra1,extra2\n2,Bob\n"
        records = parser.parse_csv(csv_data)
        assert len(records) == 2
        assert records[0]["id"] == "1"
        assert records[0]["name"] == "Alice"

    def test_parse_csv_empty_returns_empty_list(self, parser: MultiFormatParser):
        assert parser.parse_csv("") == []
        assert parser.parse_csv("   \n\n  ") == []

    def test_parse_csv_header_only_returns_empty_list(self, parser: MultiFormatParser):
        assert parser.parse_csv("id,name,role\n") == []


# ==============================================================================
# 3. JSON & JSONL Parsing Unit Tests
# ==============================================================================

class TestJsonParsing:
    def test_parse_json_array_of_objects(self, parser: MultiFormatParser):
        data = [
            {"id": "j-1", "name": "Neo", "skills": ["kung fu", "hacking"]},
            {"id": "j-2", "name": "Trinity", "skills": ["combat", "motorcycles"]},
        ]
        records = parser.parse_json(json.dumps(data))
        assert len(records) == 2
        assert records[0]["name"] == "Neo"
        assert records[1]["skills"] == ["combat", "motorcycles"]

    def test_parse_json_all_wrapper_keys(self, parser: MultiFormatParser):
        for wrapper_key in ["profiles", "data", "results", "items", "records"]:
            payload = {wrapper_key: [{"id": f"wrap-{wrapper_key}", "name": "Agent Smith"}]}
            records = parser.parse_json(json.dumps(payload))
            assert len(records) == 1, f"Failed for wrapper key: {wrapper_key}"
            assert records[0]["id"] == f"wrap-{wrapper_key}"

    def test_parse_json_single_object_wrapped(self, parser: MultiFormatParser):
        payload = {"id": "single-1", "name": "Morpheus", "role": "Captain"}
        records = parser.parse_json(json.dumps(payload))
        assert len(records) == 1
        assert records[0]["name"] == "Morpheus"

    def test_parse_jsonl_with_empty_and_corrupt_lines(self, parser: MultiFormatParser):
        jsonl_content = (
            '{"id": "1", "name": "Valid One"}\n'
            '\n'
            '   \n'
            '{corrupted line this is not json}\n'
            '{"id": "2", "name": "Valid Two"}\n'
            'another bad line\n'
        )
        records = parser.parse_json(jsonl_content)
        assert len(records) == 2
        assert records[0]["name"] == "Valid One"
        assert records[1]["name"] == "Valid Two"

    def test_parse_json_unicode_and_emojis(self, parser: MultiFormatParser):
        data = [
            {"id": "u-1", "full_name": "Björn Müller", "location": "München", "notes": "Softwareentwickler 🚀"},
            {"id": "u-2", "full_name": "José García", "location": "Madrid", "notes": "Diseñador ✨"},
        ]
        records = parser.parse_json(json.dumps(data, ensure_ascii=False))
        assert len(records) == 2
        assert records[0]["full_name"] == "Björn Müller"
        assert "🚀" in records[0]["notes"]
        assert records[1]["full_name"] == "José García"

    def test_parse_json_filters_non_dict_items(self, parser: MultiFormatParser):
        # Arrays with mixed primitives and objects should only keep dicts
        mixed = ["string", 123, None, {"id": "valid", "name": "Object"}]
        records = parser.parse_json(json.dumps(mixed))
        assert len(records) == 1
        assert records[0]["id"] == "valid"


# ==============================================================================
# 4. TXT Parsing & Line Repair Unit Tests
# ==============================================================================

class TestTxtParsing:
    def test_clean_txt_content_uniform_prefix(self, parser: MultiFormatParser):
        raw = (
            "D:\\Export\\data.csv(1): id,name,job\n"
            "D:\\Export\\data.csv(2): 101,Alice,Engineer\n"
            "D:\\Export\\data.csv(3): 102,Bob,Manager\n"
        )
        cleaned = parser.clean_txt_content(raw)
        assert "D:\\Export" not in cleaned
        records = parser.parse_txt(raw)
        assert len(records) == 2
        assert records[0]["name"] == "Alice"
        assert records[1]["name"] == "Bob"

    def test_clean_txt_continuation_lines_repair(self, parser: MultiFormatParser):
        # When a CSV row was split across lines by upstream tools and prefixed
        raw = (
            "id,full_name,job_title,job_company_name\n"
            "201,Ada Lovelace,Senior Architect,Analytical Engines\n"
            "202,Charles Babbage,\n"
            "H:\\Logs\\dump.csv(45): Chief Engineer,Babbage Systems\n"
        )
        records = parser.parse_txt(raw)
        assert len(records) == 2
        assert records[0]["full_name"] == "Ada Lovelace"
        assert records[1]["id"] == "202"
        assert records[1]["full_name"] == "Charles Babbage"
        assert records[1]["job_title"] == "Chief Engineer"

    def test_parse_txt_crlf_mixed_newlines(self, parser: MultiFormatParser):
        raw = "id,name,role\r\n1,Alice,Dev\n2,Bob,QA\r\n"
        records = parser.parse_txt(raw)
        assert len(records) == 2
        assert records[0]["name"] == "Alice"
        assert records[1]["name"] == "Bob"


# ==============================================================================
# 5. Stream Sources & Encodings Unit Tests
# ==============================================================================

class TestStreamsAndEncodings:
    def test_parse_from_raw_bytes(self, parser: MultiFormatParser):
        content = "id,name\n1,Tester\n".encode("utf-8")
        records, metrics = parser.parse(content, format_hint=FormatType.CSV)
        assert len(records) == 1
        assert metrics.record_count == 1
        assert metrics.detected_format == FormatType.CSV
        assert metrics.total_bytes == len(content)

    def test_parse_from_bytes_io(self, parser: MultiFormatParser):
        stream = io.BytesIO(b'[{"id": "b-1", "name": "Stream"}]')
        records, metrics = parser.parse(stream, filename="stream.json")
        assert len(records) == 1
        assert metrics.detected_format == FormatType.JSON
        assert records[0]["name"] == "Stream"

    def test_parse_from_string_io(self, parser: MultiFormatParser):
        stream = io.StringIO("id,name\n1,StringStream\n")
        records, metrics = parser.parse(stream, filename="stream.csv")
        assert len(records) == 1
        assert records[0]["name"] == "StringStream"

    def test_parse_from_file_path(self, parser: MultiFormatParser):
        with tempfile.NamedTemporaryFile(suffix=".csv", mode="w", encoding="utf-8", delete=False) as f:
            f.write("id,name\n1,FileUser\n")
            temp_path = Path(f.name)

        try:
            records, metrics = parser.parse(temp_path)
            assert len(records) == 1
            assert metrics.detected_format == FormatType.CSV
            assert records[0]["name"] == "FileUser"
        finally:
            if temp_path.exists():
                temp_path.unlink()

    def test_decode_bytes_latin1_fallback(self, parser: MultiFormatParser):
        # \xe9 is 'é' in Latin-1 / ISO-8859-1 which is invalid standalone in UTF-8
        latin1_bytes = b"id,name\n1,Ren\xe9 Descartes\n"
        records, metrics = parser.parse(latin1_bytes, format_hint=FormatType.CSV)
        assert len(records) == 1
        assert "Ren" in records[0]["name"]

    def test_metrics_measure_duration_and_counts(self, parser: MultiFormatParser):
        content = "id,name\n1,A\n2,B\n3,C\n"
        records, metrics = parser.parse(content, filename="test.csv")
        assert isinstance(metrics, ParseMetrics)
        assert metrics.record_count == 3
        assert metrics.total_bytes == len(content.encode("utf-8"))
        assert metrics.duration_ms >= 0.0
        assert metrics.detected_format == FormatType.CSV
