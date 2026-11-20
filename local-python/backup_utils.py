import os
import io
import shutil
import sqlite3
import zipfile
import database as db


def create_backup_zip() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        if os.path.exists(db.DB_PATH):
            zf.write(db.DB_PATH, "data/recipe_manager.db")
        for sub in ("attachments", "recipe_images"):
            sub_dir = os.path.join(db.DATA_DIR, sub)
            if os.path.exists(sub_dir):
                for fn in os.listdir(sub_dir):
                    fp = os.path.join(sub_dir, fn)
                    if os.path.isfile(fp):
                        zf.write(fp, f"data/{sub}/{fn}")
    buf.seek(0)
    return buf.getvalue()


def restore_backup_zip(zip_bytes: bytes) -> str:
    with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
        names = zf.namelist()
        if "data/recipe_manager.db" not in names:
            raise ValueError("유효한 백업 ZIP이 아닙니다 (data/recipe_manager.db 누락).")

        os.makedirs(db.DATA_DIR, exist_ok=True)
        tmp_db = os.path.join(db.DATA_DIR, "restore_tmp.db")
        with open(tmp_db, "wb") as f:
            f.write(zf.read("data/recipe_manager.db"))

        chk = sqlite3.connect(tmp_db)
        res = chk.execute("PRAGMA integrity_check;").fetchone()
        chk.close()
        if not res or res[0] != "ok":
            os.remove(tmp_db)
            raise ValueError("백업 데이터베이스 무결성 검증에 실패했습니다.")

        shutil.move(tmp_db, db.DB_PATH)
        for member in names:
            if member.startswith(("data/attachments/", "data/recipe_images/")) and not member.endswith("/"):
                target = os.path.join(db.BASE_DIR, member)
                os.makedirs(os.path.dirname(target), exist_ok=True)
                with open(target, "wb") as out_f:
                    out_f.write(zf.read(member))

    db.init_db()
    return "백업 데이터 복원 및 v2.7.0 스키마 마이그레이션이 완료되었습니다."
