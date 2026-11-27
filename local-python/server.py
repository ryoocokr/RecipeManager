import os
import socket
import threading
import webbrowser
from typing import Optional, List, Any
from pydantic import BaseModel
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import uvicorn

import database as db

app = FastAPI(title="RecipeManager v2.7.11-Local PWA")
STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
db.init_db()


class TodoCreateIn(BaseModel):
    title: str
    detail: Optional[str] = ""
    next_action: Optional[str] = ""
    follow_up_date: Optional[str] = ""
    is_unassigned: Optional[bool] = False
    work_type: Optional[str] = "일반/단독 실행"
    parent_id: Optional[Any] = None
    requester_dept: Optional[str] = ""
    requester: Optional[str] = ""
    assignee: Optional[str] = "유철형"
    lot_id: Optional[str] = ""
    recipe_id: Optional[str] = ""
    product: Optional[Any] = ""
    step: Optional[str] = ""
    equipment: Optional[Any] = ""
    due_date: Optional[str] = ""
    priority: Optional[str] = "보통"
    status: Optional[str] = "미완료"
    images_base64: Optional[List[str]] = []


class TodoUpdateIn(BaseModel):
    title: Optional[str] = None
    detail: Optional[str] = None
    next_action: Optional[str] = None
    follow_up_date: Optional[str] = None
    is_unassigned: Optional[bool] = None
    work_type: Optional[str] = None
    parent_id: Optional[Any] = None
    requester_dept: Optional[str] = None
    requester: Optional[str] = None
    assignee: Optional[str] = None
    lot_id: Optional[str] = None
    recipe_id: Optional[str] = None
    product: Optional[Any] = None
    step: Optional[str] = None
    equipment: Optional[Any] = None
    due_date: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    images_base64: Optional[List[str]] = []


class ReorderIn(BaseModel):
    ordered_ids: List[int]


class RecipeCreateIn(BaseModel):
    recipe_type: str = "HANDLER"
    name: str
    version: Optional[str] = "v2.7.11-Local"
    products: Optional[Any] = ""
    step: Optional[str] = ""
    equipments: Optional[Any] = ""
    setup_date: Optional[str] = ""
    setup_date_unknown: Optional[bool] = False
    history_note: Optional[str] = ""
    xml_content: Optional[str] = ""
    description: Optional[str] = ""
    linked_vision_ids: Optional[List[int]] = []
    linked_handler_ids: Optional[List[int]] = []
    images_base64: Optional[List[str]] = []


class RecipeUpdateIn(BaseModel):
    name: str
    version: Optional[str] = "v2.7.11-Local"
    products: Optional[Any] = ""
    step: Optional[str] = ""
    equipments: Optional[Any] = ""
    setup_date: Optional[str] = ""
    setup_date_unknown: Optional[bool] = False
    history_note: Optional[str] = ""
    actor: Optional[str] = "유철형"
    xml_content: Optional[str] = ""
    description: Optional[str] = ""
    linked_vision_ids: Optional[List[int]] = None
    linked_handler_ids: Optional[List[int]] = None
    images_base64: Optional[List[str]] = []


class RecipeHistoryCreateIn(BaseModel):
    detail: str
    actor: Optional[str] = "유철형"
    created_at: Optional[str] = "" 


class MasterAddIn(BaseModel):
    category: str
    items: Any


class DiffIn(BaseModel):
    src_dir: str
    dst_dir: str


@app.get("/")
def root_index():
    return FileResponse(os.path.join(STATIC_DIR, "index.html"))


@app.get("/api/bootstrap")
def api_bootstrap():
    return {
        "version": db.APP_VERSION,
        "today": db.today_kst_str(),
        "todos": db.get_todos(),
        "recipes": db.get_recipes("ALL"),
        "master": db.get_all_master(),
        "options": {
            "Equipment": db.get_master_options("Equipment"),
            "Product": db.get_master_options("Product"),
            "Step": db.get_master_options("Step"),
            "Department": db.get_master_options("Department"),
            "Assignee": db.get_master_options("Assignee"),
        },
        "audit_logs": db.get_audit_logs(100),
        "default_src_dir": os.path.join(db.BASE_DIR, "sample_recipe_folder/source_pkg"),
        "default_dst_dir": os.path.join(db.BASE_DIR, "sample_recipe_folder/target_eqp01"),
    }


@app.post("/api/todos")
def api_create_todo(body: TodoCreateIn):
    try:
        tid = db.create_todo(body.model_dump())
        return {"id": tid}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.put("/api/todos/{todo_id}")
def api_update_todo(todo_id: int, body: TodoUpdateIn):
    try:
        db.update_todo(todo_id, body.model_dump(exclude_unset=True))
        return {"ok": True}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/api/todos/{todo_id}")
def api_delete_todo(todo_id: int):
    db.delete_todo(todo_id)
    return {"ok": True}


@app.post("/api/todos/reorder")
def api_reorder_todos(body: ReorderIn):
    db.reorder_todos(body.ordered_ids)
    return {"ok": True}


@app.post("/api/recipes")
def api_create_recipe(body: RecipeCreateIn):
    try:
        rid = db.create_recipe(body.model_dump())
        return {"id": rid}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.put("/api/recipes/{recipe_id}")
def api_update_recipe(recipe_id: int, body: RecipeUpdateIn):
    try:
        db.update_recipe(recipe_id, body.model_dump())
        return {"ok": True}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))




@app.post("/api/recipes/{recipe_id}/history")
def api_add_recipe_history(recipe_id: int, body: RecipeHistoryCreateIn):
    try:
        return db.add_recipe_history_entry(recipe_id, body.detail, body.actor or "유철형", body.created_at or "")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/recipes/{recipe_id}/copy")
def api_copy_recipe(recipe_id: int):
    try:
        return db.copy_recipe(recipe_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/api/recipes/{recipe_id}")
def api_delete_recipe(recipe_id: int):
    db.delete_recipe(recipe_id)
    return {"ok": True}


@app.post("/api/master")
def api_add_master(body: MasterAddIn):
    added = db.ensure_master_items(body.category, body.items)
    return {"added": added}


@app.post("/api/diff")
def api_diff(body: DiffIn):
    return db.scan_folder_diff(body.src_dir, body.dst_dir)


@app.get("/api/files/todo_attachments/{fname}")
def get_todo_file(fname: str):
    safe = os.path.basename(fname)
    fp = os.path.join(db.ATTACHMENTS_DIR, safe)
    if not os.path.exists(fp):
        raise HTTPException(status_code=404, detail="파일 없음")
    return FileResponse(fp)


@app.get("/api/files/recipe_images/{fname}")
def get_recipe_file(fname: str):
    safe = os.path.basename(fname)
    fp = os.path.join(db.RECIPE_IMAGES_DIR, safe)
    if not os.path.exists(fp):
        raise HTTPException(status_code=404, detail="파일 없음")
    return FileResponse(fp)




class MasterUpdateIn(BaseModel):
    name: str
    description: Optional[str] = None
    code: Optional[str] = None


@app.put("/api/master/{item_id}")
def api_update_master(item_id: int, body: MasterUpdateIn):
    try:
        return db.update_master_item(item_id, body.name, body.description, body.code)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/api/master/{item_id}")
def api_delete_master(item_id: int, force: bool = False):
    try:
        return db.delete_master_item(item_id, force=force)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


def _find_free_port(start_port=8765):
    for p in range(start_port, start_port + 25):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(("127.0.0.1", p)) != 0:
                return p
    return start_port


if __name__ == "__main__":
    port = _find_free_port(8765)
    url = f"http://127.0.0.1:{port}"
    threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")
