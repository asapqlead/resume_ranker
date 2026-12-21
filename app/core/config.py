import os

from dotenv import load_dotenv

if not os.getenv("VERCEL"):
    load_dotenv()

MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
AI_KEY = os.getenv("GEMINI_API_KEY", "")
# Leave room below the serverless request limit. Each request carries one file.
MAX_BYTES = 4 * 1024 * 1024
