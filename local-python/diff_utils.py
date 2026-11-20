import os
import io
import base64
import difflib
import hashlib
import numpy as np
from PIL import Image, ImageChops


def _sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def compare_folders(folder_a: str, folder_b: str) -> dict:
    if not os.path.isdir(folder_a) or not os.path.isdir(folder_b):
        raise ValueError("유효한 폴더 경로 2개를 모두 입력해 주세요.")

    def scan(root_dir: str) -> dict[str, str]:
        res = {}
        for r, _, files in os.walk(root_dir):
            for fn in files:
                fp = os.path.join(r, fn)
                rel = os.path.relpath(fp, start=root_dir).replace("\\", "/")
                res[rel] = fp
        return res

    map_a = scan(folder_a)
    map_b = scan(folder_b)
    all_keys = sorted(set(map_a.keys()) | set(map_b.keys()))

    rows = []
    for rel in all_keys:
        if rel not in map_a:
            rows.append({"file": rel, "status": "대상(B)에만 추가", "hash_a": "-", "hash_b": _sha256_file(map_b[rel])[:12]})
        elif rel not in map_b:
            rows.append({"file": rel, "status": "대상(B)에서 누락", "hash_a": _sha256_file(map_a[rel])[:12], "hash_b": "-"})
        else:
            ha = _sha256_file(map_a[rel])
            hb = _sha256_file(map_b[rel])
            rows.append({
                "file": rel,
                "status": "일치" if ha == hb else "내용 불일치",
                "hash_a": ha[:12],
                "hash_b": hb[:12],
            })
    return {"total": len(rows), "diff_count": sum(1 for r in rows if r["status"] != "일치"), "rows": rows}


def compare_texts(text_a: str, text_b: str) -> dict:
    lines_a = (text_a or "").splitlines()
    lines_b = (text_b or "").splitlines()
    diff_lines = list(difflib.unified_diff(lines_a, lines_b, fromfile="기준(A)", tofile="대상(B)", lineterm=""))
    return {"identical": len(diff_lines) == 0, "diff_text": "\n".join(diff_lines)}


def compare_images_b64(bytes_a: bytes, bytes_b: bytes, threshold: int = 15) -> dict:
    sha_a = hashlib.sha256(bytes_a).hexdigest()[:16]
    sha_b = hashlib.sha256(bytes_b).hexdigest()[:16]

    img_a = Image.open(io.BytesIO(bytes_a)).convert("RGB")
    img_b = Image.open(io.BytesIO(bytes_b)).convert("RGB").resize(img_a.size)

    diff = ImageChops.difference(img_a, img_b)
    arr = np.array(diff).max(axis=2)
    mask = arr > threshold
    match_pct = round(100.0 * (1.0 - float(mask.mean())), 2)

    overlay = np.array(img_b).copy()
    overlay[mask] = [220, 38, 38]
    out_img = Image.fromarray(overlay)

    buf = io.BytesIO()
    out_img.save(buf, format="PNG")
    mask_b64 = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

    return {
        "exact_hash": sha_a == sha_b,
        "sha_a": sha_a,
        "sha_b": sha_b,
        "match_pct": match_pct,
        "diff_pixels": int(mask.sum()),
        "mask_b64": mask_b64,
    }
