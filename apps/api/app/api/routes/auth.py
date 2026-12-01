from fastapi import APIRouter, status
from pydantic import BaseModel

from app.core.security import create_access_token

router = APIRouter(prefix="/auth", tags=["Authentication"])


class LoginRequest(BaseModel):
    email: str
    password: str


@router.post("/session", status_code=status.HTTP_501_NOT_IMPLEMENTED)
async def create_session(payload: LoginRequest) -> dict:
    """Credential lookup is pending the user repository and database login service."""
    raise NotImplementedError
