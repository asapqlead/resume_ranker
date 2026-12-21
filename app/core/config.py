import os

from dotenv import load_dotenv

ON_VERCEL = os.getenv("VERCEL") == "1"
if not ON_VERCEL:
    load_dotenv()

MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
AI_KEY = os.getenv("GEMINI_API_KEY", "")
# Leave room below the serverless request limit. Each request carries one file.
MAX_BYTES = 4 * 1024 * 1024
MAX_PDF_PAGES = 10
MAX_TEXT_CHARS = 15_000
MAX_OUTPUT_TOKENS = 2048
