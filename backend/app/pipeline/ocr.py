import os
import io
import re
import json
import queue
import base64
import subprocess
import threading
import asyncio
import cv2
import numpy as np
from PIL import Image
import httpx
from app.core.config import settings

OCR_WORKER_SCRIPT = os.path.join(os.path.dirname(__file__), "ocr_worker.js")

class _SingleOcrWorker:
    def __init__(self):
        self._proc = None
        self._req_id = 0

    def _ensure_started(self):
        if self._proc is None or self._proc.poll() is not None:
            self._proc = subprocess.Popen(
                ["node", OCR_WORKER_SCRIPT],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                text=True,
                encoding="utf-8",
                bufsize=1
            )

    def request(self, payload: dict) -> dict:
        for attempt in range(2):
            try:
                self._ensure_started()
                self._req_id += 1
                req_id = self._req_id
                payload_with_id = dict(payload)
                payload_with_id["id"] = req_id

                line = json.dumps(payload_with_id, ensure_ascii=False) + "\n"
                self._proc.stdin.write(line)
                self._proc.stdin.flush()

                while True:
                    resp_line = self._proc.stdout.readline()
                    if not resp_line:
                        raise RuntimeError("OCR worker closed stdout unexpectedly")
                    resp_line = resp_line.strip()
                    if not resp_line.startswith("{"):
                        continue
                    resp = json.loads(resp_line)
                    if resp.get("id") == req_id:
                        return resp
            except Exception:
                self.restart()
                if attempt == 1:
                    return {"ok": False, "error": "OCR worker failed"}
        return {"ok": False}

    def restart(self):
        if self._proc is not None:
            try:
                self._proc.kill()
            except Exception:
                pass
            self._proc = None

class PersistentOcrPool:
    """
    Parallel Node Tesseract.js workerlar havzasi (4x tezroq o'qish uchun).
    """
    def __init__(self, size: int = 4):
        self._size = max(1, size)
        self._pool: queue.Queue[_SingleOcrWorker] = queue.Queue()
        self._initialized = False
        self._init_lock = threading.Lock()

    def _init_workers(self):
        if self._initialized:
            return
        with self._init_lock:
            if not self._initialized:
                for _ in range(self._size):
                    self._pool.put(_SingleOcrWorker())
                self._initialized = True

    def request(self, payload: dict) -> dict:
        self._init_workers()
        worker = self._pool.get()
        try:
            return worker.request(payload)
        finally:
            self._pool.put(worker)

_ocr_worker = PersistentOcrPool(size=settings.OCR_WORKERS)

def repair_ocr_text(text: str) -> str:
    """
    Komiks/manga shriftlarida uchraydigan OCR xatolarini va chekka chiziq shovqinlarini tozalash.
    """
    if not text:
        return ""

    t = re.sub(r"\s+", " ", text).strip()

    # Radial chiziqlardan kelib chiqqan uzun tire va belgilarni olib tashlash
    t = re.sub(r"—{1,}|--+|={1,}|~{2,}", " ", t)
    t = re.sub(r"(?:^|\s)[|\\/_]+(?:\s|$)", " ", t)
    t = re.sub(r"^[|\\/_~=—\-\s]+", "", t)
    t = re.sub(r"[|\\/_~=—\-\s]+$", "", t)
    t = re.sub(r"\s+", " ", t).strip()

    # Yakka '|' -> 'I'
    t = re.sub(r"(^|\s)\|(\s|$|['’])", r"\1I\2", t)
    t = re.sub(r"^\|(?=[A-Z])", "I", t)

    # Komiks shriftidagi odatiy harf almashishlarini tuzatish
    replacements = [
        (r"\bGO[O0]P\b", "GOOD"),
        (r"\b600[DP]\b", "GOOD"),
        (r"\bAN[PC]\b", "AND"),
        (r"\bENP\b", "END"),
        (r"\bP[I12\|]+P\b", "DID"),
        (r"\bp2\|p\b", "DID"),
        (r"\bPAP\b", "DAD"),
        (r"\bPAC\b", "DAD"),
        (r"\bHAP\b", "HAD"),
        (r"\bDAD\s+S\s+LEFT\b", "DAD IS LEFT"),
        (r"\bSEOLL\b", "SEOUL"),
        (r"\bSFLIT\b", "SPLIT"),
        (r"\bBLINNY\b", "BUNNY"),
        (r"\bTHATZ/\b", "THAT?!"),
        (r"\bUST\b", "JUST"),
        (r"\bUF\b", "UP"),
        (r"\bTHERE'S\s+50\b", "THERE'S SO"),
        (r"\b50\s+(MUCH|GOOD|HARD|BAD|MANY|FAST|LONG|FAR|SORRY|THAT)\b", r"SO \1"),
        (r"\b(AND|SO|OR|BUT)\s+co\s+(?=[A-Z])", r"\1 "),
        (r"\s+co\s+(?=KNOW|MUCH|FAR|LONG)", " "),
    ]
    for pattern, repl in replacements:
        t = re.sub(pattern, repl, t, flags=re.IGNORECASE if pattern.startswith(r"\bp2") else 0)

    # Gap boshida qirqilib qolgan "I " olmoshini tiklash
    t = re.sub(r"^THINK\s+(WE'RE|I'M|HE'S|SHE'S|THEY'RE|IT'S)\b", r"I THINK \1", t)
    t = re.sub(r"^THOUGHT\s+(HAD|THEY'D|HE'D|WE'D)\b", r"I THOUGHT \1", t)

    # So'z ichidagi '0' -> 'O'
    t = re.sub(r"(?<=[A-Z])0(?=[A-Z])", "O", t)
    t = re.sub(r"(?<=[A-Z]{2})0\b", "O", t)

    # Tire bilan bo'lingan so'zlarni ulash: "SUBOR- DINATES?" -> "SUBORDINATES?"
    t = re.sub(r"([A-Za-z])-\s+([A-Za-z])", r"\1\2", t)

    return re.sub(r"\s+", " ", t).strip()

def _is_colorful_graphic_badge(img_bgr: np.ndarray, x: int, y: int, w: int, h: int) -> bool:
    """
    Rangli stilizatsiyalangan logotip/watermark (masalan Fropi.NET) ustidagi
    soxta matnni ajratib olish.
    """
    img_h, img_w = img_bgr.shape[:2]
    rx = max(0, min(x, img_w - 1))
    ry = max(0, min(y, img_h - 1))
    rw = max(1, min(w, img_w - rx))
    rh = max(1, min(h, img_h - ry))
    roi = img_bgr[ry:ry+rh, rx:rx+rw]
    if roi.size == 0:
        return False
    hsv = cv2.cvtColor(roi, cv2.COLOR_BGR2HSV)
    mean_sat = float(np.mean(hsv[:, :, 1]))
    return mean_sat > 68.0

def _is_anchor_line(line: dict, img_w: int, img_h: int) -> bool:
    txt = line.get("text", "").strip()
    conf = float(line.get("confidence", 0))
    w = line.get("width", 0)
    h = line.get("height", 0)

    if w <= 8 or h <= 8:
        return False
    if w > img_w * 0.88 or h > img_h * 0.22:
        return False

    # Juda tor vertikal chiziqlar (ramkalar)
    if h > w * 3.5 and len(txt) <= 2:
        return False

    # Emotsional qisqa pufakchalar (?!, !!, ...)
    if txt in {"?!", "!?", "!!", "??", "..."} and conf >= 72:
        return True

    # Radial chiziq shovqinlari (——, =, --)
    if re.fullmatch(r"[\W_0-9]+", txt):
        return False

    letters = re.findall(r"[A-Za-z\u0400-\u04ff\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]", txt)
    if len(letters) < 2:
        return False

    # 2-3 harfli so'z haddan tashqari katta bo'sh maydon/chizmani qamrab olsa (radial chiziqlar: "aon" 369x219)
    if len(letters) <= 4 and h > 110 and conf < 78:
        return False

    # 2 harfli bitta tasodifiy shovqin ("Ts", "Al", "co") emasligini tekshirish
    if len(letters) <= 2 and conf < 88:
        return False

    non_space = re.sub(r"\s+", "", txt)
    if non_space and (len(letters) / len(non_space)) < 0.45:
        return False

    return conf >= 58

def _measure_bubble_interior(img_bgr: np.ndarray, tx: int, ty: int, tw: int, th: int) -> tuple[int, int, int, int]:
    """
    Matn blokining atrofidan pufakcha devorigacha bo'lgan xavfsiz ichki to'rtburchakni aniqlash.
    3 ta parallel nur orqali egri devorlar va qo'shni rangli pufakchalarga tegmasdan aniq cheklaydi.
    """
    img_h, img_w = img_bgr.shape[:2]
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)

    # Matn atrofidagi haqiqiy pufakcha fonini aniqlash (yuqori/pastki chetlardan)
    pad_sample = 8
    sx0 = max(0, tx - pad_sample)
    sy0 = max(0, ty - pad_sample)
    sx1 = min(img_w, tx + tw + pad_sample)
    sy1 = min(img_h, ty + th + pad_sample)
    patch = gray[sy0:sy1, sx0:sx1]
    patch_bgr = img_bgr[sy0:sy1, sx0:sx1]

    if patch.size > 0:
        bg_val = float(np.percentile(patch, 82))
        is_light_bg = bg_val > 130
        if not is_light_bg:
            bg_val = float(np.percentile(patch, 22))
        bg_bgr = np.median(patch_bgr.reshape(-1, 3), axis=0)
    else:
        bg_val = 255.0
        is_light_bg = True
        bg_bgr = np.array([255.0, 255.0, 255.0])

    max_expand_x = max(12, int(tw * 0.22))
    max_expand_y = max(10, int(th * 0.22))

    def scan_ray(dx: int, dy: int, limit: int, start_x: int, start_y: int) -> int:
        dist = 0
        for step in range(4, limit + 1, 2):
            px = start_x + dx * step
            py = start_y + dy * step
            if px < 4 or px >= img_w - 4 or py < 4 or py >= img_h - 4:
                break
            pix = float(gray[py, px])
            # Qora/rangli chegara yoki qo'shni binafsha pufakcha bo'lsa to'xtaydi
            if is_light_bg and pix < bg_val - 28:
                break
            if not is_light_bg and pix > bg_val + 30:
                break
            color_diff = float(np.max(np.abs(img_bgr[py, px].astype(float) - bg_bgr)))
            if color_diff > 45.0:
                break
            dist = step
        return max(4, dist - 4)

    # 3 ta parallel nur bo'yicha eng xavfsiz minimal masofa
    y_samples = [
        max(0, min(img_h - 1, ty + int(th * 0.25))),
        max(0, min(img_h - 1, ty + int(th * 0.50))),
        max(0, min(img_h - 1, ty + int(th * 0.75))),
    ]
    x_samples = [
        max(0, min(img_w - 1, tx + int(tw * 0.25))),
        max(0, min(img_w - 1, tx + int(tw * 0.50))),
        max(0, min(img_w - 1, tx + int(tw * 0.75))),
    ]

    ex_left = min(scan_ray(-1, 0, max_expand_x, tx, py) for py in y_samples)
    ex_right = min(scan_ray(1, 0, max_expand_x, tx + tw, py) for py in y_samples)
    ex_top = min(scan_ray(0, -1, max_expand_y, px, ty) for px in x_samples)
    ex_bottom = min(scan_ray(0, 1, max_expand_y, px, ty + th) for px in x_samples)

    bx = max(0, tx - ex_left)
    by = max(0, ty - ex_top)
    bx2 = min(img_w, tx + tw + ex_right)
    by2 = min(img_h, ty + th + ex_bottom)

    return bx, by, max(20, bx2 - bx), max(20, by2 - by)

def cluster_lines_to_bubbles(lines: list[dict], img_bgr: np.ndarray, lang: str = "eng") -> list[dict]:
    """
    OCR chiziqlarini toza dialog pufakchalariga birlashtirish.
    """
    if not lines:
        return []

    img_h, img_w = img_bgr.shape[:2]
    anchors = [l for l in lines if _is_anchor_line(l, img_w, img_h)]
    if not anchors:
        return []

    # Qo'shni chiziqlarni qutqarish
    rescued = list(anchors)
    for cand in lines:
        if cand in anchors:
            continue
        ctxt = cand.get("text", "").strip()
        cconf = float(cand.get("confidence", 0))
        cw, ch = cand.get("width", 0), cand.get("height", 0)
        if cconf < 22 or cw <= 6 or ch <= 6 or ch > img_h * 0.14 or cw > img_w * 0.78:
            continue
        # Sof tire/chiziq shovqinlari qo'shilmasin ("——", "=")
        if not re.search(r"[A-Za-z0-9?!]{2,}", ctxt) and ctxt not in {"?", "!", "ME"}:
            continue
        if re.fullmatch(r"[\W_]+", ctxt) and ctxt not in {"?", "!", "?!"}:
            continue

        c_letters = re.findall(r"[A-Za-z]", ctxt)
        c_upper_ratio = (sum(1 for ch_l in c_letters if ch_l.isupper()) / len(c_letters)) if c_letters else 1.0

        c_cx = cand["x"] + cw / 2.0
        for a in anchors:
            atxt = a.get("text", "").strip()
            a_letters = re.findall(r"[A-Za-z]", atxt)
            a_is_upper = bool(a_letters and sum(1 for ch_l in a_letters if ch_l.isupper()) / len(a_letters) > 0.8)
            if a_is_upper and cconf < 60 and c_upper_ratio < 0.5 and ctxt not in {"?", "!", "?!"}:
                continue

            aw, ah = a["width"], a["height"]
            a_cx = a["x"] + aw / 2.0
            v_gap = max(0, max(cand["y"] - (a["y"] + ah), a["y"] - (cand["y"] + ch)))
            v_overlap = max(0, min(cand["y"] + ch, a["y"] + ah) - max(cand["y"], a["y"]))
            h_overlap = max(0, min(cand["x"] + cw, a["x"] + aw) - max(cand["x"], a["x"]))
            h_gap = max(0, max(cand["x"] - (a["x"] + aw), a["x"] - (cand["x"] + cw)))

            same_row_punct = v_overlap >= 0.4 * min(ah, ch) and h_gap <= max(35, ah * 0.8)
            vert_neighbor = v_gap <= max(18, ah * 1.30) and (h_overlap > 0 or abs(c_cx - a_cx) <= max(cw, aw) * 0.48)
            if (same_row_punct or vert_neighbor) and 0.40 * ah <= ch <= 1.85 * ah:
                rescued.append(cand)
                break

    # Har bir qatorni alohida tozalab, ma'nosiz tire shovqinlarini olib tashlash
    cleaned_lines = []
    for item in rescued:
        repaired_piece = repair_ocr_text(item["text"])
        if not repaired_piece:
            continue
        copy_item = dict(item)
        copy_item["clean_piece"] = repaired_piece
        cleaned_lines.append(copy_item)

    if not cleaned_lines:
        return []

    cleaned_lines.sort(key=lambda l: (l["y"], l["x"]))
    clusters: list[list[dict]] = []

    for line in cleaned_lines:
        lw, lh = line["width"], line["height"]
        lx0, ly0, lx1, ly1 = line["x"], line["y"], line["x"] + lw, line["y"] + lh
        l_cx = (lx0 + lx1) / 2.0

        best_cluster = None
        best_dist = 1e9

        for cl in clusters:
            c_x0 = min(item["x"] for item in cl)
            c_y0 = min(item["y"] for item in cl)
            c_x1 = max(item["x"] + item["width"] for item in cl)
            c_y1 = max(item["y"] + item["height"] for item in cl)
            c_w = c_x1 - c_x0
            c_cx = (c_x0 + c_x1) / 2.0
            avg_lh = sum(item["height"] for item in cl) / len(cl)
            ref_h = max(avg_lh, lh)

            if ly0 >= c_y1:
                v_gap = ly0 - c_y1
            elif c_y0 >= ly1:
                v_gap = c_y0 - ly1
            else:
                v_gap = 0

            if v_gap > max(24, ref_h * 1.40):
                continue

            # Balandlik nomutanosibligi (masalan 55px matn tagida 219px rasm chizig'ini qo'shmaslik)
            if lh > avg_lh * 2.2 or avg_lh > lh * 2.2:
                continue

            h_overlap = max(0, min(lx1, c_x1) - max(lx0, c_x0))
            h_gap = max(0, max(lx0 - c_x1, c_x0 - lx1))
            v_overlap = max(0, min(ly1, c_y1) - max(ly0, c_y0))
            same_row_neighbor = v_overlap >= 0.35 * min(lh, c_y1 - c_y0) and h_gap <= max(40, ref_h * 0.9)

            min_w = min(lw, c_w)
            overlap_ratio = h_overlap / float(max(1, min_w))
            center_diff = abs(l_cx - c_cx)

            # 8-shaklidagi ikkita pufakchani ajratish qoidasi
            if not same_row_neighbor and center_diff > max(70, 0.42 * max(lw, c_w)) and v_gap > 0.55 * ref_h:
                continue

            if same_row_neighbor or overlap_ratio >= 0.22 or center_diff <= max(75, 0.45 * max(lw, c_w)):
                if v_gap < best_dist:
                    best_dist = v_gap
                    best_cluster = cl

        if best_cluster is not None:
            best_cluster.append(line)
        else:
            clusters.append([line])

    blocks = []
    for cl in clusters:
        cl.sort(key=lambda item: (item["y"], item["x"]))
        tx0 = min(item["x"] for item in cl)
        ty0 = min(item["y"] for item in cl)
        tx1 = max(item["x"] + item["width"] for item in cl)
        ty1 = max(item["y"] + item["height"] for item in cl)
        tw = max(10, tx1 - tx0)
        th = max(10, ty1 - ty0)

        raw_text = " ".join(item["text"].strip() for item in cl)
        repaired_full = repair_ocr_text(" ".join(item["clean_piece"] for item in cl))
        if not repaired_full:
            continue

        avg_conf = sum(float(item.get("confidence", 0)) for item in cl) / len(cl)

        # Rangli grafika/logotip ustidagi bitta qisqa shovqin so'zni (masalan Fropi.NET) o'tkazib yuboramiz
        if len(cl) == 1 and avg_conf < 82 and len(repaired_full.split()) <= 2:
            if _is_colorful_graphic_badge(img_bgr, tx0, ty0, tw, th):
                continue

        bx, by, bw, bh = _measure_bubble_interior(img_bgr, tx0, ty0, tw, th)

        line_boxes = []
        for item in cl:
            pad = max(4, int(item["height"] * 0.12))
            lx = max(0, item["x"] - pad)
            ly = max(0, item["y"] - pad)
            lw = min(img_w - lx, item["width"] + pad * 2)
            lh = min(img_h - ly, item["height"] + pad * 2)
            line_boxes.append({"x": int(lx), "y": int(ly), "width": int(lw), "height": int(lh)})

        blocks.append({
            "x": int(bx),
            "y": int(by),
            "width": int(bw),
            "height": int(bh),
            "text_x": int(tx0),
            "text_y": int(ty0),
            "text_width": int(tw),
            "text_height": int(th),
            "center_x": int(bx + bw / 2),
            "center_y": int(by + bh / 2),
            "text": repaired_full,
            "raw_text": raw_text,
            "confidence": round(avg_conf / 100.0, 3),
            "line_boxes": line_boxes,
            "is_bubble": True,
        })

    band_h = max(100, int(img_h / 12))
    blocks.sort(key=lambda b: (b["y"] // band_h, -b["center_x"]))
    for idx, b in enumerate(blocks):
        b["order"] = idx + 1

    return blocks

async def _vision_ocr_and_detect(image_path: str) -> list[dict] | None:
    """
    Agar Claude, OpenAI yoki Gemini API kaliti bo'lsa, har qanday tildagi matnlarni aniq o'qish.
    """
    has_claude = bool(settings.ANTHROPIC_API_KEY and settings.ANTHROPIC_API_KEY != "your_anthropic_api_key_here")
    has_openai = bool(settings.OPENAI_API_KEY and settings.OPENAI_API_KEY != "your_openai_api_key_here")
    has_gemini = bool(settings.GEMINI_API_KEY and settings.GEMINI_API_KEY != "your_gemini_api_key_here")

    if not (has_claude or has_openai or has_gemini):
        return None

    try:
        pil_img = Image.open(image_path).convert("RGB")
        orig_w, orig_h = pil_img.size
        scale = 1.0
        if orig_w > 1200:
            scale = orig_w / 1200.0
            pil_img = pil_img.resize((1200, int(orig_h / scale)), Image.Resampling.LANCZOS)

        buf = io.BytesIO()
        pil_img.save(buf, format="JPEG", quality=90)
        b64 = base64.b64encode(buf.getvalue()).decode("utf-8")

        prompt = (
            "Detect every speech bubble and dialogue/narration text box in this comic/manga page (any language: Japanese, Korean, Chinese, English, Russian, etc.). "
            "Do NOT include watermarks, site logos, or tiny stylized SFX sound effects unless inside a speech bubble. "
            "Return ONLY a JSON array: [{\"x\": int, \"y\": int, \"width\": int, \"height\": int, \"text\": \"exact transcribed text\", \"is_bubble\": true}]. "
            f"Image dimensions are {pil_img.size[0]}x{pil_img.size[1]}."
        )

        content_text = ""
        async with httpx.AsyncClient(timeout=35.0) as client:
            if has_claude:
                res = await client.post(
                    "https://api.anthropic.com/v1/messages",
                    headers={
                        "x-api-key": settings.ANTHROPIC_API_KEY,
                        "anthropic-version": "2023-06-01",
                        "content-type": "application/json",
                    },
                    json={
                        "model": "claude-3-5-sonnet-20241022",
                        "max_tokens": 2500,
                        "messages": [{
                            "role": "user",
                            "content": [
                                {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": b64}},
                                {"type": "text", "text": prompt},
                            ],
                        }],
                    },
                )
                if res.status_code == 200:
                    content_text = res.json().get("content", [{}])[0].get("text", "")
            elif has_openai:
                res = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}", "Content-Type": "application/json"},
                    json={
                        "model": "gpt-4o-mini",
                        "max_tokens": 2500,
                        "messages": [{
                            "role": "user",
                            "content": [
                                {"type": "text", "text": prompt},
                                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}},
                            ],
                        }],
                    },
                )
                if res.status_code == 200:
                    content_text = res.json().get("choices", [{}])[0].get("message", {}).get("content", "")
            elif has_gemini:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={settings.GEMINI_API_KEY}"
                res = await client.post(
                    url,
                    json={
                        "contents": [{
                            "parts": [
                                {"text": prompt},
                                {"inline_data": {"mime_type": "image/jpeg", "data": b64}},
                            ]
                        }]
                    },
                )
                if res.status_code == 200:
                    parts = res.json().get("candidates", [{}])[0].get("content", {}).get("parts", [])
                    content_text = parts[0].get("text", "") if parts else ""

        match = re.search(r"\[[\s\S]*\]", content_text)
        if match:
            raw_items = json.loads(match.group(0))
            blocks = []
            for idx, item in enumerate(raw_items):
                txt = (item.get("text") or "").strip()
                if not txt:
                    continue
                bx = int(item["x"] * scale)
                by = int(item["y"] * scale)
                bw = int(item["width"] * scale)
                bh = int(item["height"] * scale)
                blocks.append({
                    "x": bx,
                    "y": by,
                    "width": bw,
                    "height": bh,
                    "center_x": int(bx + bw / 2),
                    "center_y": int(by + bh / 2),
                    "text": txt,
                    "confidence": 0.95,
                    "is_bubble": bool(item.get("is_bubble", True)),
                    "order": idx + 1,
                })
            return blocks
    except Exception:
        pass

    return None

def _detect_and_ocr_local_sync(image_path: str, lang: str = "eng") -> list[dict]:
    """
    Parallel Node Tesseract worker havzasi orqali tez va aniq o'qish.
    """
    abs_path = os.path.abspath(image_path)
    img_bgr = cv2.imread(abs_path)
    if img_bgr is None:
        return []

    resp = _ocr_worker.request({
        "cmd": "scan_page",
        "image_path": abs_path,
        "target_w": 1200,
        "invert": False,
        "lang": lang,
    })

    lines = resp.get("lines", []) if resp.get("ok") else []

    # Agar sahifa juda qorong'i bo'lsa va oq matn bo'lishi mumkin bo'lsa
    mean_lum = float(np.mean(cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)))
    if mean_lum < 85 and len([l for l in lines if l.get("confidence", 0) >= 60]) == 0:
        inv_resp = _ocr_worker.request({
            "cmd": "scan_page",
            "image_path": abs_path,
            "target_w": 1200,
            "invert": True,
            "lang": lang,
        })
        if inv_resp.get("ok"):
            lines.extend(inv_resp.get("lines", []))

    blocks = cluster_lines_to_bubbles(lines, img_bgr, lang=lang)

    # Pass 2: Faqat past ishonchlilik (< 78%) bo'lgan bloklarni PSM 6 orqali aniqlashtirish
    low_conf_indices = [i for i, b in enumerate(blocks) if 0.45 <= b.get("confidence", 1.0) < 0.78]
    if low_conf_indices:
        crops_req = []
        img_h, img_w = img_bgr.shape[:2]
        for i in low_conf_indices:
            b = blocks[i]
            pad = 10
            cx = max(0, b["text_x"] - pad)
            cy = max(0, b["text_y"] - pad)
            cw = min(img_w - cx, b["text_width"] + pad * 2)
            ch = min(img_h - cy, b["text_height"] + pad * 2)
            crops_req.append({"x": cx, "y": cy, "width": cw, "height": ch})

        crop_resp = _ocr_worker.request({
            "cmd": "ocr_crops",
            "image_path": abs_path,
            "boxes": crops_req,
            "lang": lang,
        })
        if crop_resp.get("ok"):
            for i, res in zip(low_conf_indices, crop_resp.get("results", [])):
                c_txt = repair_ocr_text(res.get("text", ""))
                c_conf = float(res.get("confidence", 0)) / 100.0
                if c_txt and c_conf > blocks[i]["confidence"] and len(c_txt) >= 3:
                    blocks[i]["text"] = c_txt
                    blocks[i]["confidence"] = round(c_conf, 3)

    return blocks

async def detect_and_ocr_page(image_path: str, lang: str = "eng") -> list[dict]:
    vision_blocks = await _vision_ocr_and_detect(image_path)
    if vision_blocks is not None:
        return vision_blocks

    return await asyncio.to_thread(_detect_and_ocr_local_sync, image_path, lang)

async def extract_texts_from_page(image_path: str, bubbles: list[dict]) -> list[str]:
    if not bubbles:
        return []
    abs_path = os.path.abspath(image_path)
    resp = await asyncio.to_thread(_ocr_worker.request, {
        "cmd": "ocr_crops",
        "image_path": abs_path,
        "boxes": [{"x": b["x"], "y": b["y"], "width": b["width"], "height": b["height"]} for b in bubbles],
        "lang": "eng",
    })
    if resp.get("ok"):
        return [repair_ocr_text(r.get("text", "")) for r in resp.get("results", [])]
    return ["" for _ in bubbles]
