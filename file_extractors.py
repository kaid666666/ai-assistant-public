"""Extract bounded plain text from user-uploaded documents and source files."""

from __future__ import annotations

from io import BytesIO
import json
import os
from pathlib import Path
import tokenize
from zipfile import BadZipFile, ZipFile

from docx import Document
from openpyxl import load_workbook
from pptx import Presentation
from pypdf import PdfReader


MAX_UPLOAD_FILE_BYTES = 30 * 1024 * 1024
MAX_UPLOAD_FILE_LABEL = "30 MB"
MAX_EXTRACTED_FILE_CHARS = 50_000
MAX_OFFICE_EXPANDED_BYTES = 50 * 1024 * 1024
MAX_PDF_PAGES = 100
MAX_WORKBOOK_SHEETS = 50
MAX_WORKBOOK_ROWS = 10_000

TEXT_EXTENSIONS = frozenset({
    ".txt", ".md", ".markdown", ".rst", ".csv", ".tsv", ".json", ".jsonl",
    ".xml", ".yaml", ".yml", ".toml", ".ini", ".cfg", ".conf", ".log",
    ".tex", ".bib", ".py", ".pyw", ".m", ".js", ".mjs", ".cjs", ".jsx",
    ".ts", ".tsx", ".html", ".htm", ".css", ".scss", ".less", ".vue",
    ".svelte", ".java", ".kt", ".kts", ".c", ".h", ".cc", ".cpp", ".cxx",
    ".hpp", ".cs", ".go", ".rs", ".rb", ".php", ".swift", ".scala", ".sh",
    ".bash", ".zsh", ".ps1", ".bat", ".cmd", ".sql", ".r", ".jl", ".lua",
    ".dart", ".sol", ".asm", ".v", ".sv", ".vhd", ".vhdl", ".f", ".f90",
    ".f95", ".ipynb",
})
DOCUMENT_EXTENSIONS = frozenset({".pdf", ".docx", ".pptx", ".xlsx"})
SUPPORTED_EXTENSIONS = TEXT_EXTENSIONS | DOCUMENT_EXTENSIONS
SPECIAL_TEXT_FILENAMES = frozenset({
    "dockerfile", "makefile", "cmakelists.txt", ".gitignore", ".gitattributes",
    ".env.example", "requirements.txt",
})


def safe_upload_name(filename: str) -> str:
    name = os.path.basename((filename or "").replace("\\", "/")).strip()
    name = "".join(char for char in name if char >= " " and char not in "\x7f")[:180]
    return name or "附件"


def is_supported_file(filename: str) -> bool:
    name = safe_upload_name(filename)
    return name.casefold() in SPECIAL_TEXT_FILENAMES or Path(name).suffix.lower() in SUPPORTED_EXTENSIONS


def _decode_text(raw: bytes, extension: str) -> str:
    if extension in {".py", ".pyw"}:
        try:
            encoding, _ = tokenize.detect_encoding(BytesIO(raw).readline)
            return raw.decode(encoding)
        except (LookupError, SyntaxError, UnicodeDecodeError):
            pass
    encodings = ["utf-8-sig"]
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        encodings.append("utf-16")
    encodings.extend(("gb18030", "big5"))
    for encoding in encodings:
        try:
            return raw.decode(encoding)
        except (LookupError, UnicodeDecodeError):
            continue
    raise ValueError("无法识别文件编码，请先转换为 UTF-8")


def _validate_office_archive(raw: bytes) -> None:
    try:
        with ZipFile(BytesIO(raw)) as archive:
            members = archive.infolist()
            expanded = sum(member.file_size for member in members)
            if len(members) > 10_000 or expanded > MAX_OFFICE_EXPANDED_BYTES:
                raise ValueError("Office 文件解压后过大，已拒绝处理")
    except BadZipFile as exc:
        raise ValueError("Office 文件已损坏或格式不正确") from exc


def _extract_pdf(raw: bytes) -> tuple[str, bool]:
    if not raw.startswith(b"%PDF-"):
        raise ValueError("PDF 文件格式不正确")
    reader = PdfReader(BytesIO(raw), strict=False)
    if reader.is_encrypted:
        try:
            unlocked = reader.decrypt("")
        except Exception:
            unlocked = 0
        if not unlocked:
            raise ValueError("暂不支持需要密码的 PDF")
    page_count = len(reader.pages)
    text = "\n\n".join(
        reader.pages[index].extract_text() or ""
        for index in range(min(page_count, MAX_PDF_PAGES))
    )
    if not text.strip():
        raise ValueError("PDF 中没有可提取文字；扫描版 PDF 暂需先进行 OCR")
    return text, page_count > MAX_PDF_PAGES


def _extract_docx(raw: bytes) -> tuple[str, bool]:
    _validate_office_archive(raw)
    document = Document(BytesIO(raw))
    parts = [paragraph.text for paragraph in document.paragraphs if paragraph.text.strip()]
    for table in document.tables:
        for row in table.rows:
            value = "\t".join(cell.text for cell in row.cells).strip()
            if value:
                parts.append(value)
    return "\n".join(parts), False


def _extract_pptx(raw: bytes) -> tuple[str, bool]:
    _validate_office_archive(raw)
    presentation = Presentation(BytesIO(raw))
    parts = []
    for number, slide in enumerate(presentation.slides, 1):
        if number > MAX_PDF_PAGES:
            break
        slide_parts = []
        for shape in slide.shapes:
            text = getattr(shape, "text", "")
            if isinstance(text, str) and text.strip():
                slide_parts.append(text.strip())
        if slide_parts:
            parts.append(f"【第 {number} 页】\n" + "\n".join(slide_parts))
    return "\n\n".join(parts), len(presentation.slides) > MAX_PDF_PAGES


def _extract_xlsx(raw: bytes) -> tuple[str, bool]:
    _validate_office_archive(raw)
    workbook = load_workbook(BytesIO(raw), read_only=True, data_only=False)
    parts = []
    row_count = 0
    truncated = len(workbook.sheetnames) > MAX_WORKBOOK_SHEETS
    try:
        for sheet in workbook.worksheets[:MAX_WORKBOOK_SHEETS]:
            parts.append(f"【工作表：{sheet.title}】")
            for row in sheet.iter_rows(values_only=True):
                values = ["" if value is None else str(value) for value in row[:200]]
                if any(values):
                    parts.append("\t".join(values).rstrip())
                row_count += 1
                if row_count >= MAX_WORKBOOK_ROWS:
                    truncated = True
                    break
            if row_count >= MAX_WORKBOOK_ROWS:
                break
    finally:
        workbook.close()
    return "\n".join(parts), truncated


def _extract_notebook(raw: bytes) -> tuple[str, bool]:
    payload = json.loads(_decode_text(raw, ".json"))
    cells = payload.get("cells", []) if isinstance(payload, dict) else []
    parts = []
    for index, cell in enumerate(cells, 1):
        if not isinstance(cell, dict):
            continue
        source = cell.get("source", "")
        source = "".join(source) if isinstance(source, list) else str(source or "")
        if source.strip():
            parts.append(f"【{cell.get('cell_type', 'cell')} {index}】\n{source.strip()}")
    return "\n\n".join(parts), False


def _finish_text(text: str, forced_truncated: bool = False) -> tuple[str, bool, int]:
    text = str(text or "").replace("\x00", "").replace("\r\n", "\n").replace("\r", "\n").strip()
    if not text:
        raise ValueError("文件中没有可提取的文字")
    original_chars = len(text)
    truncated = forced_truncated or original_chars > MAX_EXTRACTED_FILE_CHARS
    if original_chars > MAX_EXTRACTED_FILE_CHARS:
        text = text[:MAX_EXTRACTED_FILE_CHARS].rstrip()
    if truncated:
        text += "\n\n[附件内容过长，后续内容已截断]"
    return text, truncated, original_chars


def extract_uploaded_file(filename: str, raw: bytes) -> dict:
    name = safe_upload_name(filename)
    if not raw:
        raise ValueError("文件为空")
    if len(raw) > MAX_UPLOAD_FILE_BYTES:
        raise ValueError(f"单个文件不能超过 {MAX_UPLOAD_FILE_LABEL}")
    if not is_supported_file(name):
        raise ValueError("不支持这种文件格式")

    extension = Path(name).suffix.lower()
    try:
        if extension == ".pdf":
            text, forced_truncated = _extract_pdf(raw)
        elif extension == ".docx":
            text, forced_truncated = _extract_docx(raw)
        elif extension == ".pptx":
            text, forced_truncated = _extract_pptx(raw)
        elif extension == ".xlsx":
            text, forced_truncated = _extract_xlsx(raw)
        elif extension == ".ipynb":
            text, forced_truncated = _extract_notebook(raw)
        else:
            text, forced_truncated = _decode_text(raw, extension), False
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("文件解析失败，请确认文件未损坏") from exc

    text, truncated, original_chars = _finish_text(text, forced_truncated)
    return {
        "name": name,
        "text": text,
        "size": len(raw),
        "chars": len(text),
        "original_chars": original_chars,
        "token_estimate": max(1, (len(text.encode("utf-8")) + 3) // 4),
        "truncated": truncated,
    }
