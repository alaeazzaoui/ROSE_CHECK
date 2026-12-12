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


@router.get("/mobile-units")
def list_mobile_units(db=Depends(get_db)):
    """Passages des unités mobiles en cours ou à venir, du plus proche au plus lointain."""
    return db.execute(
        """SELECT id, city, place, start_date, end_date, opening_hours, campaign, walk_in, is_demo,
                  latitude::float AS latitude, longitude::float AS longitude
           FROM app.mobile_units
           WHERE is_active AND end_date >= CURRENT_DATE
           ORDER BY start_date, city"""
    ).fetchall()