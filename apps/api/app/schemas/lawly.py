from pydantic import BaseModel, Field


class LawlyRequest(BaseModel):
    question: str = Field(min_length=8, max_length=4000)


class LawlyCitation(BaseModel):
    article: str
    title: str
    source_url: str


class LawlyResponse(BaseModel):
    assistant: str = "Lawly"
    answer: str
    draft: str | None = None
    citations: list[LawlyCitation]
    human_review_required: bool = True
