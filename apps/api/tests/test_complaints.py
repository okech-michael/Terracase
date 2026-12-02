from app.services.reference_service import generate_case_reference, generate_complaint_reference
from app.services.ai import get_assessment_provider
import pytest


def test_complaint_reference_format():
    reference = generate_complaint_reference()
    assert reference.startswith("ACC-")
    assert len(reference) >= 16


def test_case_reference_format():
    reference = generate_case_reference()
    assert reference.startswith("CASE-")
    assert len(reference) >= 16


@pytest.mark.asyncio
async def test_unconfigured_ai_is_pending():
    provider = get_assessment_provider()
    assessment = await provider.assess({
        "title": "Test",
        "description": "Test complaint",
        "category": "other",
        "advocate_name": None,
        "document_count": 0,
    })
    assert assessment.status == "pending"
    assert assessment.provider if hasattr(assessment, "provider") else True
