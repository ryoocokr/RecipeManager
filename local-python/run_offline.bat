@echo off
if exist wheels (
    pip install --no-index --find-links=wheels -r requirements.txt
) else (
    pip install -r requirements.txt
)
python server.py
pause
