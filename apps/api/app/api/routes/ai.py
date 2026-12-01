from fastapi import APIRouter, Depends, HTTPException, status

from app.api.routes.auth import get_current_user
from app.models.models import User
from app.schemas.lawly import LawlyRequest, LawlyResponse
from app.services.lawly import LawlyConfigurationError, ask_lawly

router = APIRouter(prefix="/ai", tags=["AI assistance"])


@router.post("/lawly", response_model=LawlyResponse)
async def lawly_assistance(
    payload: LawlyRequest,
    user: User = Depends(get_current_user),
) -> LawlyResponse:
    try:
        generation, citations = await ask_lawly(user.role.name, payload.question)
    except LawlyConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    return LawlyResponse(
        answer=generation.answer,
        draft=generation.draft,
        citations=citations,
    )
