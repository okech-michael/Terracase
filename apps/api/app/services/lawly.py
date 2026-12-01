import json

import httpx
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.models.base import RoleName

CONSTITUTION_SOURCE = "https://klrc.go.ke/index.php/constitution-of-kenya"
BILL_OF_RIGHTS_SOURCE = (
    "https://klrc.go.ke/index.php/constitution-of-kenya/"
    "110-chapter-four-the-bill-of-rights/112-part-2-rights-and-fundamental-freedoms"
)

CONSTITUTION_ARTICLES = {
    "10": {
        "title": "National values and principles of governance",
        "principle": (
            "Public decision-making should reflect constitutional values including "
            "human dignity, equality, human rights, inclusion, good governance, "
            "transparency, and accountability."
        ),
        "source_url": CONSTITUTION_SOURCE,
    },
    "27": {
        "title": "Equality and freedom from discrimination",
        "principle": (
            "People are equal before the law and should receive equal protection "
            "and benefit of the law without discrimination."
        ),
        "source_url": BILL_OF_RIGHTS_SOURCE,
    },
    "31": {
        "title": "Right to privacy",
        "principle": (
            "A person's privacy, communications, and information relating to "
            "their private affairs are protected."
        ),
        "source_url": BILL_OF_RIGHTS_SOURCE,
    },
    "35": {
        "title": "Access to information",
        "principle": (
            "Citizens have a right of access to information held by the State, "
            "subject to the Constitution and applicable law."
        ),
        "source_url": BILL_OF_RIGHTS_SOURCE,
    },
    "47": {
        "title": "Fair administrative action",
        "principle": (
            "Administrative action should be expeditious, efficient, lawful, "
            "reasonable, and procedurally fair. Where rights are adversely affected, "
            "written reasons are required."
        ),
        "source_url": BILL_OF_RIGHTS_SOURCE,
    },
    "48": {
        "title": "Access to justice",
        "principle": (
            "The State must ensure access to justice for all persons and take "
            "reasonable steps to ensure that fees do not impede access."
        ),
        "source_url": BILL_OF_RIGHTS_SOURCE,
    },
    "50": {
        "title": "Fair hearing",
        "principle": (
            "A person has the right to have a dispute resolved in a fair and "
            "public hearing before a court or, where appropriate, another "
            "independent and impartial tribunal or body."
        ),
        "source_url": BILL_OF_RIGHTS_SOURCE,
    },
    "159(2)(c)": {
        "title": "Alternative dispute resolution",
        "principle": (
            "In exercising judicial authority, courts are to promote alternative "
            "forms of dispute resolution, including reconciliation, mediation, "
            "arbitration, and traditional dispute resolution, subject to the "
            "Constitution."
        ),
        "source_url": CONSTITUTION_SOURCE,
    },
}

ROLE_ARTICLES: dict[RoleName, tuple[str, ...]] = {
    RoleName.ADMIN: ("10", "27", "31", "47", "48"),
    RoleName.REGISTRY_OFFICER: ("10", "27", "35", "47", "48", "50"),
    RoleName.COMPLAINANT: ("27", "31", "47", "48", "50"),
    RoleName.INVESTIGATOR: ("10", "27", "31", "35", "47", "50"),
    RoleName.ADR_OFFICER: ("10", "27", "47", "48", "50", "159(2)(c)"),
    RoleName.ADVOCATE: ("27", "31", "47", "48", "50"),
    RoleName.HUDUMA_STAFF: ("10", "27", "31", "47", "48"),
}


class LawlyGeneration(BaseModel):
    answer: str = Field(min_length=1, max_length=10000)
    draft: str | None = Field(default=None, max_length=10000)
    articles: list[str] = Field(default_factory=list, max_length=12)


class LawlyConfigurationError(Exception):
    pass


async def ask_lawly(role: RoleName, question: str) -> tuple[LawlyGeneration, list[dict[str, str]]]:
    settings = get_settings()
    if settings.ai_provider.strip().lower() != "openai" or not settings.ai_api_key:
        raise LawlyConfigurationError("Lawly is unavailable until an AI provider and API key are configured.")

    article_ids = ROLE_ARTICLES[role]
    references = {
        article: CONSTITUTION_ARTICLES[article]
        for article in article_ids
    }
    async with httpx.AsyncClient(timeout=45) as client:
        response = await client.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {settings.ai_api_key}"},
            json={
                "model": settings.ai_model or "gpt-4o-mini",
                "response_format": {"type": "json_object"},
                "messages": [
                    {
                        "role": "system",
                        "content": (
                            "You are Lawly, a Constitution of Kenya 2010 research and "
                            "workflow assistant for a case-management system. Use only "
                            "the supplied constitutional article summaries as your "
                            "constitutional basis. Explain and paraphrase; do not quote "
                            "at length, invent article references, give definitive legal "
                            "advice, determine liability, or make decisions. Tailor "
                            "practical workflow help to the authenticated user's role. "
                            "If asked to draft registration information, produce a "
                            "clear draft and identify missing facts without inventing "
                            "them. Return JSON with answer, optional draft, and articles "
                            "(article identifiers actually relied on). Mark uncertainty."
                        ),
                    },
                    {
                        "role": "user",
                        "content": json.dumps(
                            {
                                "authenticated_role": role.value,
                                "task": question,
                                "constitutional_references": references,
                            },
                            ensure_ascii=False,
                        ),
                    },
                ],
            },
        )
        response.raise_for_status()
        content = response.json()["choices"][0]["message"]["content"]

    generation = LawlyGeneration.model_validate_json(content)
    generation.articles = [
        article for article in dict.fromkeys(generation.articles)
        if article in references
    ]
    citations = [
        {
            "article": article,
            "title": references[article]["title"],
            "source_url": references[article]["source_url"],
        }
        for article in generation.articles
    ]
    return generation, citations
