import io
import os
import tempfile


tmp = tempfile.TemporaryDirectory(dir=os.path.dirname(__file__))
os.environ.setdefault("SOCKETIO_ASYNC_MODE", "threading")
os.environ["SQLITE_PATH"] = os.path.join(tmp.name, "file_attachments.db")

import app_tecent
from docx import Document
from file_extractors import extract_uploaded_file, is_supported_file
from openpyxl import Workbook
from pptx import Presentation
from pypdf import PdfWriter


def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def saved_bytes(document):
    stream = io.BytesIO()
    document.save(stream)
    return stream.getvalue()


def demo():
    matlab = extract_uploaded_file("solver.m", "function y = solver(x)\ny = x.^2;\nend".encode())
    assert matlab["name"] == "solver.m"
    assert "function y" in matlab["text"]
    assert matlab["token_estimate"] > 0
    python = extract_uploaded_file("分析.py", "# -*- coding: gbk -*-\nprint('你好')".encode("gbk"))
    assert "你好" in python["text"]
    assert is_supported_file("main.py")
    assert is_supported_file("script.m")
    assert is_supported_file("Dockerfile")
    assert not is_supported_file("program.exe")

    document = Document()
    document.add_heading("课程报告", level=1)
    document.add_paragraph("Word 正文")
    table = document.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "列一"
    table.cell(0, 1).text = "列二"
    assert "Word 正文" in extract_uploaded_file("report.docx", saved_bytes(document))["text"]

    presentation = Presentation()
    slide = presentation.slides.add_slide(presentation.slide_layouts[1])
    slide.shapes.title.text = "汇报标题"
    slide.placeholders[1].text = "PPT 正文"
    assert "PPT 正文" in extract_uploaded_file("slides.pptx", saved_bytes(presentation))["text"]

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "数据"
    sheet.append(["模型", "分数"])
    sheet.append(["A", 98])
    xlsx = extract_uploaded_file("scores.xlsx", saved_bytes(workbook))
    assert "工作表：数据" in xlsx["text"] and "A\t98" in xlsx["text"]

    notebook = b'{"cells":[{"cell_type":"code","source":["print(1)\\n"]}]}'
    assert "print(1)" in extract_uploaded_file("demo.ipynb", notebook)["text"]

    blank_pdf = io.BytesIO()
    writer = PdfWriter()
    writer.add_blank_page(width=100, height=100)
    writer.write(blank_pdf)
    try:
        extract_uploaded_file("scan.pdf", blank_pdf.getvalue())
    except ValueError as exc:
        assert "OCR" in str(exc)
    else:
        raise AssertionError("blank PDF should require OCR")

    rich = app_tecent.rich_display_content("分析代码", [], [matlab])
    parsed = app_tecent.parse_rich_message_content(rich)
    assert parsed["text"] == "分析代码"
    assert parsed["files"][0]["name"] == "solver.m"
    prompt = app_tecent.message_text_with_files("找出问题", parsed["files"])
    assert "solver.m" in prompt and "function y" in prompt
    many_files = [{"name": f"part-{index}.txt", "text": "x", "size": 1} for index in range(12)]
    assert len(app_tecent.normalize_input_files(many_files)) == 12
    tiny_image = "data:image/png;base64,aQ=="
    assert len(app_tecent.normalize_input_images([tiny_image] * 12)) == 12
    assert app_tecent.MAX_TOTAL_ATTACHMENT_BYTES == 5 * 1024 * 1024 * 1024
    assert app_tecent.MAX_UPLOAD_FILE_BYTES == 30 * 1024 * 1024
    try:
        app_tecent.validate_total_attachment_bytes([], [{"size": app_tecent.MAX_TOTAL_ATTACHMENT_BYTES + 1}])
    except ValueError as exc:
        assert "5 GB" in str(exc)
    else:
        raise AssertionError("mixed attachment total size should be limited")
    try:
        app_tecent.normalize_input_files([
            {"name": f"large-{index}.txt", "text": "x", "size": app_tecent.MAX_UPLOAD_FILE_BYTES}
            for index in range(app_tecent.MAX_TOTAL_ATTACHMENT_BYTES // app_tecent.MAX_UPLOAD_FILE_BYTES + 1)
        ])
    except ValueError as exc:
        assert "5 GB" in str(exc)
    else:
        raise AssertionError("attachment total size should be limited")
    deferred = app_tecent.defer_message_files({
        "role": "user", "type": "rich", "content": rich
    })
    assert deferred["files_omitted"] is True
    assert deferred["file_count"] == 1
    assert "function y" not in deferred["content"]
    assert "solver.m" in deferred["content"]

    app_tecent.storage.SQLITE_PATH = os.environ["SQLITE_PATH"]
    app_tecent.storage.DATABASE_URL = ""
    app_tecent.storage.init_db()
    app_tecent.STORAGE_READY = True
    client = app_tecent.app.test_client()
    assert client.post(
        "/api/attachments/extract",
        data={"file": (io.BytesIO(b"print(1)"), "demo.py")},
    ).status_code == 401
    account = client.post("/api/auth/register", json={"username": "files", "pin": "123456"}).get_json()
    uploaded = client.post(
        "/api/attachments/extract",
        data={"file": (io.BytesIO(b"disp('ok')"), "demo.m")},
        headers=auth_header(account["token"]),
    )
    assert uploaded.status_code == 200
    assert uploaded.get_json()["file"]["text"] == "disp('ok')"

    app_tecent.storage.upsert_chat(account["user"]["id"], "files-chat")
    app_tecent.storage.append_message(account["user"]["id"], "files-chat", "user", rich, "rich")
    history = app_tecent.stored_chat_history(account["user"]["id"], "files-chat", "openai")
    assert "function y" in history[-1]["content"]


if __name__ == "__main__":
    demo()
    print("file attachment checks passed")
