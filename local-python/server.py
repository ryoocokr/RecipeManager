import os
import socket
import threading
import webbrowser
from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import uvicorn

import database as db
import diff_utils
import backup_utils

db.init_db()

app = FastAPI(title="RecipeManager v2.7.0 Offline PWA", version="2.7.0")

STATIC_DIR = os.path.join(db.BASE_DIR, "static")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.mount("/media/attachments", StaticFiles(directory=db.ATTACHMENTS_DIR), name="attachments")
app.mount("/media/recipe_images", StaticFiles(directory=db.RECIPE_IMAGES_DIR), name="recipe_images")


@app.get("/")
def serve_index():
    return FileResponse(os.path.join(STATIC_DIR, "index.html"))


@app.get("/manifest.json")
def serve_manifest():
    return FileResponse(os.path.join(STATIC_DIR, "manifest.json"), media_type="application/manifest+json")


@app.get("/sw.js")
def serve_sw():
    return FileResponse(os.path.join(STATIC_DIR, "sw.js"), media_type="application/javascript")


@app.get("/icon.svg")
def serve_icon():
    return FileResponse(os.path.join(STATIC_DIR, "icon.svg"), media_type="image/svg+xml")


@app.get("/api/bootstrap")
def api_bootstrap():
    return {
        "server_time": db.get_kst_str("%Y-%m-%d %H:%M"),
        "today": db.get_today_str(),
        "kpi": db.get_kpi_stats(),
        "todos": db.get_todos(),
        "autocomplete": db.get_all_autocomplete(),
        "recipes": db.get_recipes_overview(),
        "master": db.get_master_data(),
        "code_mappings": db.get_code_mappings(),
        "rollouts": db.get_rollouts(),
        "sample_folder_a": os.path.join(db.BASE_DIR, "sample_recipe_folder", "EQP01"),
        "sample_folder_b": os.path.join(db.BASE_DIR, "sample_recipe_folder", "EQP02"),
    }


@app.post("/api/todos")
def api_create_todo(payload: dict):
    try:
        created = db.create_todo(payload)
        return {"ok": True, "todo": created, "kpi": db.get_kpi_stats()}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.put("/api/todos/{todo_id}")
def api_update_todo(todo_id: int, payload: dict):
    try:
        updated = db.update_todo(todo_id, payload)
        return {"ok": True, "todo": updated, "kpi": db.get_kpi_stats()}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/api/todos/{todo_id}")
def api_delete_todo(todo_id: int):
    db.delete_todo(todo_id)
    return {"ok": True, "kpi": db.get_kpi_stats()}


class ReorderPayload(BaseModel):
    ordered_ids: list[int]


@app.post("/api/todos/reorder")
def api_reorder_todos(payload: ReorderPayload):
    db.reorder_todos(payload.ordered_ids)
    return {"ok": True}


@app.post("/api/todos/{todo_id}/attachments")
async def api_upload_todo_attachment(todo_id: int, file: UploadFile = File(...)):
    raw = await file.read()
    att = db.add_todo_attachment(todo_id, file.filename or "paste.png", raw)
    return {"ok": True, "attachment": att}


@app.delete("/api/attachments/{att_id}")
def api_delete_attachment(att_id: int):
    db.delete_todo_attachment(att_id)
    return {"ok": True}


@app.post("/api/recipes")
def api_create_recipe(payload: dict):
    try:
        rid = db.create_recipe(payload)
        return {"ok": True, "recipe_id": rid}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.put("/api/recipes/{recipe_id}")
def api_update_recipe(recipe_id: int, payload: dict):
    try:
        db.update_recipe(recipe_id, payload)
        return {"ok": True}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/api/recipes/{recipe_id}")
def api_delete_recipe(recipe_id: int):
    db.delete_recipe(recipe_id)
    return {"ok": True}


@app.post("/api/recipes/{recipe_id}/images")
async def api_upload_recipe_image(recipe_id: int, file: UploadFile = File(...), tag: str = Form("ALIGN")):
    raw = await file.read()
    im = db.add_recipe_image(recipe_id, file.filename or "align.png", raw, tag)
    return {"ok": True, "image": im}


@app.delete("/api/recipe-images/{img_id}")
def api_delete_recipe_image(img_id: int):
    db.delete_recipe_image(img_id)
    return {"ok": True}


@app.post("/api/recipe-map")
def api_map_handler_vision(payload: dict):
    db.map_handler_vision(int(payload["handler_id"]), int(payload["vision_id"]), int(payload.get("seq_order", 1)))
    return {"ok": True}


@app.delete("/api/recipe-map/{map_id}")
def api_unmap_handler_vision(map_id: int):
    db.unmap_handler_vision(map_id)
    return {"ok": True}


@app.post("/api/rollouts")
def api_create_rollout(payload: dict):
    try:
        db.create_rollout(
            payload.get("title", ""),
            payload.get("handler_name", ""),
            payload.get("target_version", "v1.0"),
            payload.get("equipments", []),
        )
        return {"ok": True}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.put("/api/rollout-tasks/{task_id}")
def api_update_rollout_task(task_id: int, payload: dict):
    db.update_rollout_task(task_id, payload.get("status", "대기"), payload.get("note", ""))
    return {"ok": True}


@app.delete("/api/rollouts/{project_id}")
def api_delete_rollout(project_id: int):
    db.delete_rollout(project_id)
    return {"ok": True}


@app.post("/api/diff/folders")
def api_diff_folders(payload: dict):
    try:
        return diff_utils.compare_folders(payload.get("folder_a", ""), payload.get("folder_b", ""))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/diff/texts")
def api_diff_texts(payload: dict):
    return diff_utils.compare_texts(payload.get("text_a", ""), payload.get("text_b", ""))


@app.post("/api/diff/images")
async def api_diff_images(file_a: UploadFile = File(...), file_b: UploadFile = File(...), threshold: int = Form(15)):
    ba = await file_a.read()
    bb = await file_b.read()
    return diff_utils.compare_images_b64(ba, bb, threshold)


@app.post("/api/master")
def api_add_master(payload: dict):
    db.add_master_data(payload.get("category", ""), payload.get("value", ""))
    return {"ok": True}


@app.delete("/api/master/{item_id}")
def api_delete_master(item_id: int):
    db.delete_master_data(item_id)
    return {"ok": True}


@app.post("/api/code-mappings")
def api_add_code_mapping(payload: dict):
    try:
        db.add_code_mapping(payload)
        return {"ok": True}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/backup/download")
def api_download_backup():
    zbytes = backup_utils.create_backup_zip()
    fname = f"RecipeManager_Backup_{db.get_kst_str('%Y%m%d_%H%M%S')}.zip"
    return Response(
        content=zbytes,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@app.post("/api/backup/restore")
async def api_restore_backup(file: UploadFile = File(...)):
    try:
        raw = await file.read()
        msg = backup_utils.restore_backup_zip(raw)
        return {"ok": True, "message": msg}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


def _find_free_port(start_port: int = 8765) -> int:
    for port in range(start_port, start_port + 30):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(("127.0.0.1", port)) != 0:
                return port
    return start_port


if __name__ == "__main__":
    port = _find_free_port(8765)
    url = f"http://127.0.0.1:{port}"
    print(f"[RecipeManager v2.7.0 Offline PWA] Starting local server at {url}")
    threading.Timer(1.2, lambda: webbrowser.open(url)).start()
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")
