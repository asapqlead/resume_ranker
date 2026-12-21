import os

from dotenv import load_dotenv

if not os.getenv("VERCEL"):
    load_dotenv()

URL = os.getenv("SUPABASE_URL", "").rstrip("/")
PUBLIC_KEY = os.getenv("SUPABASE_PUBLISHABLE_KEY", "")
SECRET = os.getenv("SUPABASE_SECRET_KEY", "")
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
AI_KEY = os.getenv("GEMINI_API_KEY", "")
MAX_BYTES = 10 * 1024 * 1024
BUCKET = "smartrecruit-resumes"


def configured():
    return (
        URL.startswith("https://")
        and PUBLIC_KEY.startswith("sb_publishable_")
        and SECRET.startswith("sb_secret_")
    )
