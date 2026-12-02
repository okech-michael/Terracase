import shutil
from io import BytesIO
from types import SimpleNamespace

import pymupdf
import pytest
from docx import Document as WordDocument
from PIL import Image, ImageDraw, ImageFont

from app.core.config import get_settings
from app.services import documents
from app.services.documents import DocumentExtractionError, extract_document_text
from app.services.storage import LocalDocumentStorage


def test_extract_utf8_text_document(tmp_path):
    storage = LocalDocumentStorage(str(tmp_path))
    _, storage_key = storage.save("complaint-1", "letter.txt", b"\xef\xbb\xbfHello TerraCase")

    extracted = extract_document_text(storage, storage_key, "text/plain")

    assert extracted == "Hello TerraCase"


def test_extract_digital_pdf_text(tmp_path):
    pdf = pymupdf.open()
    pdf.new_page().insert_text((72, 72), "Digital PDF evidence")
    storage = LocalDocumentStorage(str(tmp_path))
    _, storage_key = storage.save("complaint-1", "letter.pdf", pdf.tobytes())

    extracted = extract_document_text(storage, storage_key, "application/pdf")

    assert "Digital PDF evidence" in extracted


def test_extract_word_document_text(tmp_path):
    word_document = WordDocument()
    word_document.add_paragraph("Word document evidence")
    table = word_document.add_table(rows=1, cols=1)
    table.cell(0, 0).text = "Table evidence"
    content = BytesIO()
    word_document.save(content)
    storage = LocalDocumentStorage(str(tmp_path))
    _, storage_key = storage.save("complaint-1", "letter.docx", content.getvalue())

    extracted = extract_document_text(
        storage,
        storage_key,
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )

    assert "Word document evidence" in extracted
    assert "Table evidence" in extracted


@pytest.mark.skipif(shutil.which("tesseract") is None, reason="Tesseract is not installed")
def test_extract_image_with_local_tesseract(tmp_path, monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(
        documents,
        "get_settings",
        lambda: SimpleNamespace(
            ocr_provider="tesseract",
            tesseract_cmd=settings.tesseract_cmd,
            tesseract_data_dir=settings.tesseract_data_dir,
        ),
    )
    image = Image.new("RGB", (1400, 240), "white")
    draw = ImageDraw.Draw(image)
    draw.text((40, 60), "TERRACASE OCR TEST 2468", fill="black", font=ImageFont.load_default(size=72))
    content = BytesIO()
    image.save(content, format="PNG")
    storage = LocalDocumentStorage(str(tmp_path))
    _, storage_key = storage.save("complaint-1", "scan.png", content.getvalue())

    extracted = extract_document_text(storage, storage_key, "image/png")

    assert "TERRACASE" in extracted.upper()
    assert "2468" in extracted


@pytest.mark.skipif(shutil.which("tesseract") is None, reason="Tesseract is not installed")
def test_extract_scanned_pdf_with_local_tesseract(tmp_path, monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(
        documents,
        "get_settings",
        lambda: SimpleNamespace(
            ocr_provider="tesseract",
            tesseract_cmd=settings.tesseract_cmd,
            tesseract_data_dir=settings.tesseract_data_dir,
        ),
    )
    image = Image.new("RGB", (1400, 240), "white")
    draw = ImageDraw.Draw(image)
    draw.text((40, 60), "SCANNED CASE EVIDENCE 9753", fill="black", font=ImageFont.load_default(size=72))
    image_content = BytesIO()
    image.save(image_content, format="PNG")

    pdf = pymupdf.open()
    page = pdf.new_page(width=840, height=144)
    page.insert_image(pymupdf.Rect(0, 0, 840, 144), stream=image_content.getvalue())
    storage = LocalDocumentStorage(str(tmp_path))
    _, storage_key = storage.save("complaint-1", "scan.pdf", pdf.tobytes())

    extracted = extract_document_text(storage, storage_key, "application/pdf")

    assert "SCANNED" in extracted.upper()
    assert "9753" in extracted


def test_corrupt_pdf_fails_with_actionable_error(tmp_path):
    storage = LocalDocumentStorage(str(tmp_path))
    _, storage_key = storage.save("complaint-1", "broken.pdf", b"not a PDF")

    with pytest.raises(DocumentExtractionError, match="PDF could not be opened"):
        extract_document_text(storage, storage_key, "application/pdf")
