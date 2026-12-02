from __future__ import annotations

import asyncio
import logging
import os
from datetime import datetime, timezone
from pathlib import Path

import pyttsx3
from sqlalchemy import select

from app.core.config import get_settings
from app.core.database import SessionFactory, engine
from app.models.models import (
    AudioBriefing,
    BackgroundJob,
    CaseBriefing,
    Document,
    DocumentProcessingJob,
)
from app.services.documents import extract_document_text
from app.services.storage import LocalDocumentStorage

logger = logging.getLogger("terracase.worker")
settings = get_settings()
storage = LocalDocumentStorage()


async def process_next_job() -> bool:
    async with SessionFactory() as db:
        async with db.begin():
            job = await db.scalar(
                select(BackgroundJob)
                .where(BackgroundJob.status == "queued")
                .order_by(BackgroundJob.created_at, BackgroundJob.id)
                .limit(1)
                .with_for_update(skip_locked=True)
            )
            if not job:
                return False
            job.status = "processing"
            job.attempts += 1
            job_id = job.id
            task_type = job.task_type
            entity_id = job.entity_id

    try:
        if task_type == "document_extract":
            await process_document(entity_id)
        elif task_type == "tts_briefing":
            await process_audio_briefing(entity_id)
        else:
            raise ValueError(f"Unsupported background task type: {task_type}")
    except Exception as exc:
        logger.exception("Background job %s (%s) failed", job_id, task_type)
        async with SessionFactory() as db:
            async with db.begin():
                job = await db.get(BackgroundJob, job_id)
                if job:
                    job.status = "failed"
                    job.error_message = str(exc)[:500]
                if task_type == "document_extract":
                    processing_job = await db.scalar(
                        select(DocumentProcessingJob).where(
                            DocumentProcessingJob.idempotency_key == f"document:{entity_id}:extract"
                        )
                    )
                    document = await db.get(Document, entity_id)
                    if processing_job:
                        processing_job.status = "failed"
                        processing_job.error_message = str(exc)[:500]
                    if document:
                        document.processing_status = "failed"
                        document.extraction_status = "failed"
                elif task_type == "tts_briefing":
                    audio = await db.scalar(
                        select(AudioBriefing).where(AudioBriefing.briefing_id == entity_id)
                    )
                    if audio:
                        audio.status = "failed"
                        audio.error_message = str(exc)[:500]
        return True

    async with SessionFactory() as db:
        async with db.begin():
            job = await db.get(BackgroundJob, job_id)
            if job:
                job.status = "completed"
                job.error_message = None
    return True


async def process_document(document_id: str) -> None:
    async with SessionFactory() as db:
        async with db.begin():
            document = await db.get(Document, document_id)
            if not document:
                raise ValueError(f"Document {document_id} no longer exists")
            document.processing_status = "processing"
            document.extraction_status = "processing"
            processing_job = await db.scalar(
                select(DocumentProcessingJob).where(
                    DocumentProcessingJob.idempotency_key == f"document:{document_id}:extract"
                )
            )
            if processing_job:
                processing_job.status = "processing"
            storage_key = document.storage_key
            content_type = document.content_type

    extracted_text = await asyncio.to_thread(
        extract_document_text, storage, storage_key, content_type
    )
    async with SessionFactory() as db:
        async with db.begin():
            document = await db.get(Document, document_id)
            if not document:
                raise ValueError(f"Document {document_id} no longer exists")
            document.extracted_text = extracted_text
            document.extracted_at = datetime.now(timezone.utc)
            document.extraction_status = "completed"
            document.processing_status = "completed"
            processing_job = await db.scalar(
                select(DocumentProcessingJob).where(
                    DocumentProcessingJob.idempotency_key == f"document:{document_id}:extract"
                )
            )
            if processing_job:
                processing_job.status = "completed"
                processing_job.error_message = None


async def process_audio_briefing(briefing_id: str) -> None:
    if os.name != "nt":
        raise RuntimeError("The local SAPI text-to-speech provider is available only on Windows.")

    async with SessionFactory() as db:
        briefing = await db.get(CaseBriefing, briefing_id)
        audio = await db.scalar(
            select(AudioBriefing).where(AudioBriefing.briefing_id == briefing_id)
        )
        if not briefing or not audio:
            raise ValueError(f"Audio briefing {briefing_id} no longer exists")
        if briefing.status != "approved":
            raise ValueError("Only approved case briefings can be converted to audio.")
        briefing_content = briefing.content
        audio_id = audio.id

    output_path = Path(settings.document_storage_root) / "audio" / f"{audio_id}.wav"
    output_path.parent.mkdir(parents=True, exist_ok=True)
    await asyncio.to_thread(_synthesize_audio, briefing_content, output_path)
    storage_key = output_path.relative_to(Path(settings.document_storage_root)).as_posix()

    async with SessionFactory() as db:
        async with db.begin():
            audio = await db.get(AudioBriefing, audio_id)
            if not audio:
                raise ValueError(f"Audio record {audio_id} no longer exists")
            audio.storage_key = storage_key
            audio.status = "completed"
            audio.error_message = None


def _synthesize_audio(text: str, output_path: Path) -> None:
    engine_instance = pyttsx3.init(driverName="sapi5")
    try:
        engine_instance.save_to_file(text, str(output_path))
        engine_instance.runAndWait()
    finally:
        engine_instance.stop()
    if not output_path.is_file() or output_path.stat().st_size <= 44:
        raise RuntimeError("Windows speech synthesis did not produce an audio file.")


async def run_worker() -> None:
    logger.info("TerraCase background worker started")
    try:
        while True:
            if not await process_next_job():
                await asyncio.sleep(2)
    finally:
        await engine.dispose()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(run_worker())
