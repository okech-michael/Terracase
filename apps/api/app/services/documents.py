from __future__ import annotations

from io import BytesIO
import os

import pymupdf
import pytesseract
from docx import Document as WordDocument
from PIL import Image

from app.core.config import get_settings
from app.services.storage import LocalDocumentStorage

MAX_EXTRACTED_CHARACTERS = 2_000_000
MAX_IMAGE_PIXELS = 20_000_000
MAX_PDF_PAGES = 50


class DocumentExtractionError(Exception):
    pass


def extract_document_text(storage: LocalDocumentStorage, storage_key: str, content_type: str) -> str:
    content = storage.read(storage_key)
    if content_type == "text/plain":
        try:
            return _limit_text(content.decode("utf-8-sig"))
        except UnicodeDecodeError as exc:
            raise DocumentExtractionError("Text document is not valid UTF-8.") from exc

    if content_type == "application/pdf":
        return _extract_pdf(content)
    if content_type in {"image/jpeg", "image/png"}:
        return _extract_image(content)
    if content_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        return _extract_word_document(content)
    raise DocumentExtractionError("Text extraction is not supported for this file type.")


def _extract_pdf(content: bytes) -> str:
    try:
        document = pymupdf.open(stream=content, filetype="pdf")
    except Exception as exc:
        raise DocumentExtractionError("The PDF could not be opened.") from exc

    with document:
        if document.page_count > MAX_PDF_PAGES:
            raise DocumentExtractionError(f"PDFs are limited to {MAX_PDF_PAGES} pages for extraction.")
        pages = [page.get_text("text").strip() for page in document]
        text = "\n\n".join(page for page in pages if page)
        if text.strip():
            return _limit_text(text)
        if get_settings().ocr_provider.lower() != "tesseract":
            raise DocumentExtractionError("This scanned PDF requires the local Tesseract OCR provider.")
        if document.page_count == 0:
            raise DocumentExtractionError("The PDF contains no pages.")
        try:
            return _limit_text("\n\n".join(_ocr_pdf_page(page) for page in document))
        except pytesseract.TesseractNotFoundError as exc:
            raise DocumentExtractionError("Tesseract OCR is not installed or is not on PATH.") from exc
        except pytesseract.TesseractError as exc:
            raise DocumentExtractionError(f"Tesseract OCR failed: {exc}") from exc


def _ocr_pdf_page(page: pymupdf.Page) -> str:
    pixmap = page.get_pixmap(matrix=pymupdf.Matrix(2, 2))
    if pixmap.width * pixmap.height > MAX_IMAGE_PIXELS:
        raise DocumentExtractionError("PDF pages are limited to 20 megapixels for OCR.")
    try:
        _configure_tesseract()
        return pytesseract.image_to_string(pixmap.pil_image(), timeout=60)
    except RuntimeError as exc:
        raise DocumentExtractionError(f"Tesseract OCR failed or timed out: {exc}") from exc


def _extract_image(content: bytes) -> str:
    try:
        image = Image.open(BytesIO(content))
        if image.width * image.height > MAX_IMAGE_PIXELS:
            raise DocumentExtractionError("Images are limited to 20 megapixels for OCR.")
        image.load()
        _configure_tesseract()
        return _limit_text(pytesseract.image_to_string(image, timeout=60))
    except DocumentExtractionError:
        raise
    except (OSError, Image.DecompressionBombError) as exc:
        raise DocumentExtractionError("The image could not be opened safely for OCR.") from exc
    except pytesseract.TesseractNotFoundError as exc:
        raise DocumentExtractionError("Tesseract OCR is not installed or is not on PATH.") from exc
    except pytesseract.TesseractError as exc:
        raise DocumentExtractionError(f"Tesseract OCR failed: {exc}") from exc


def _configure_tesseract() -> None:
    settings = get_settings()
    command = getattr(settings, "tesseract_cmd", None)
    data_directory = getattr(settings, "tesseract_data_dir", None)
    if command:
        pytesseract.pytesseract.tesseract_cmd = command
    if data_directory:
        os.environ["TESSDATA_PREFIX"] = data_directory


def _extract_word_document(content: bytes) -> str:
    try:
        document = WordDocument(BytesIO(content))
    except Exception as exc:
        raise DocumentExtractionError("The Word document could not be opened.") from exc
    paragraphs = [paragraph.text.strip() for paragraph in document.paragraphs if paragraph.text.strip()]
    tables = [
        " | ".join(cell.text.strip() for cell in row.cells)
        for table in document.tables
        for row in table.rows
    ]
    return _limit_text("\n".join([*paragraphs, *tables]))


def _limit_text(text: str) -> str:
    if len(text) > MAX_EXTRACTED_CHARACTERS:
        raise DocumentExtractionError(
            f"Extracted text exceeds the {MAX_EXTRACTED_CHARACTERS:,}-character limit."
        )
    return text
