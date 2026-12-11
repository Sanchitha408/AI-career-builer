from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import User
from ..services import build_graph
from ..utils import ensure_profile

router = APIRouter(prefix="/api/graph", tags=["graph"])


@router.get("")
def get_graph(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = ensure_profile(user, db)
    return build_graph(db, profile)
