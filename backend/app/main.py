from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.auth import router as auth_router
from app.centres import router as centres_router
from app.chat import router as chat_router
from app.chat_meta import router as chat_meta_router
from app.config import CORS_ORIGINS
from app.database import get_db
from app.exams import router as exams_router
from app.journal import router as journal_router
from app.reports import router as reports_router
from app.reminders import router as reminders_router

app = FastAPI(title="RoseCheck API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(centres_router)
app.include_router(chat_router)
app.include_router(chat_meta_router)
app.include_router(exams_router)
app.include_router(reminders_router)
app.include_router(journal_router)
app.include_router(reports_router)


@app.get("/api/health")
def health(db=Depends(get_db)):
    db.execute("SELECT 1")
    return {"status": "ok", "database": "ok"}