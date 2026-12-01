from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.auth import get_current_user, record_audit
from app.core.database import get_db
from app.models.models import User
from app.schemas.lawly import LawlyRequest, LawlyResponse
from app.services.lawly import LawlyConfigurationError, LawlyProviderError, ask_lawly

router = APIRouter(prefix="/ai", tags=["AI assistance"])


@router.post("/lawly", response_model=LawlyResponse)
async def lawly_assistance(
    payload: LawlyRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> LawlyResponse:
    try:
        generation, citations = await ask_lawly(
            user.role.name,
            payload.question,
            mode=payload.mode,
        )
    except LawlyConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except LawlyProviderError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
    response = LawlyResponse(
        answer=generation.answer,
        draft=generation.draft,
        citations=citations,
    )
    await record_audit(db, "lawly_assistance_requested", user.id, request)
    await db.commit()
    return response
