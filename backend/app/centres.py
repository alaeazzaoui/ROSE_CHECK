from fastapi import APIRouter, Depends

from app.database import get_db

router = APIRouter(prefix="/api/centres", tags=["centres"])


@router.get("")
def list_centres(db=Depends(get_db)):
    return db.execute(
        """SELECT id, name, city, address, phone, opening_hours,
                  latitude::float AS latitude, longitude::float AS longitude,
                  CASE WHEN kind = 'clinic' THEN 'private' ELSE 'public' END AS type
           FROM app.centers
           WHERE is_active
           ORDER BY city, name"""
    ).fetchall()