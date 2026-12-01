import os
import re
from dotenv import load_dotenv

load_dotenv()

class Settings:
    PROJECT_NAME: str = "MangaUz AI High-End Translator"
    
    # API Kalitlar
    ANTHROPIC_API_KEY: str = os.getenv("ANTHROPIC_API_KEY", "")
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    
    # Chegaralar va o'lchamlar (Render muhitida xotira xavfsizligi uchun avtomatik moslanadi)
    IS_RENDER: bool = os.getenv("RENDER", "").lower() == "true"
    MAX_FILE_SIZE_MB: int = int(os.getenv("MAX_FILE_SIZE_MB", "100"))
    CONCURRENT_PAGES: int = int(os.getenv("CONCURRENT_PAGES", "2" if IS_RENDER else "6"))
    OCR_WORKERS: int = int(os.getenv("OCR_WORKERS", "2" if IS_RENDER else "4"))
    RENDER_DPI: int = int(os.getenv("RENDER_DPI", "180" if IS_RENDER else "200"))
    WEBTOON_CHUNK_HEIGHT: int = 1500
    WEBTOON_OVERLAP: int = 200
    
    # Filtrlash parametrlari
    MIN_OCR_CONFIDENCE: float = 0.60
    TRANSLATE_SFX: bool = os.getenv("TRANSLATE_SFX", "false").lower() == "true"
    DROP_AD_PAGES: bool = os.getenv("DROP_AD_PAGES", "true").lower() == "true"
    AD_PAGE_THRESHOLD: float = 0.70  # Agar sahifaning 70% dan ortiq matni reklama bo'lsa
    
    # Reklama / Watermark / Kredit Blacklist regexlari (katta-kichik harfga e'tiborsiz)
    BLACKLIST_PATTERNS: list[re.Pattern] = [
        re.compile(r"lua\s*comic", re.IGNORECASE),
        re.compile(r"lua\s*scans", re.IGNORECASE),
        re.compile(r"fropi(?:\s*\.\s*net)?", re.IGNORECASE),
        re.compile(r"dsc\.gg", re.IGNORECASE),
        re.compile(r"discord(?:\.gg|\.com)?", re.IGNORECASE),
        re.compile(r"t\.me/[\w_]+", re.IGNORECASE),
        re.compile(r"telegram", re.IGNORECASE),
        re.compile(r"manga[_\s-]?universe", re.IGNORECASE),
        re.compile(r"\b(?:https?://)?(?:www\.)?[\w-]+\.(?:org|com|net|io|me|to|xyz|site)\b", re.IGNORECASE),
        re.compile(r"qo['ʻ`ʼ]llab-quvvat", re.IGNORECASE),
        re.compile(r"support\s+us", re.IGNORECASE),
        re.compile(r"join\s+our", re.IGNORECASE),
        re.compile(r"read\s+(?:this|more)\s+at", re.IGNORECASE),
        re.compile(r"team[_\s-]?a", re.IGNORECASE),
        re.compile(r"copyright|©", re.IGNORECASE),
        re.compile(r"translated\s+by", re.IGNORECASE),
        re.compile(r"cleaned\s+by", re.IGNORECASE),
        re.compile(r"typeset\s+by", re.IGNORECASE),
        re.compile(r"raw\s+provider", re.IGNORECASE),
        re.compile(r"scanlation", re.IGNORECASE),
        re.compile(r"brought\s+to\s+you\s+by", re.IGNORECASE),
        re.compile(r"this\s+chapter\s+has\s+been", re.IGNORECASE),
    ]

    # Shriftlar va OCR modellari
    FONT_DIR: str = os.path.join(os.path.dirname(os.path.dirname(__file__)), "fonts")
    DEFAULT_FONT: str = os.path.join(FONT_DIR, "comicbd.ttf")
    TESSDATA_DIR: str = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "tessdata")

settings = Settings()
