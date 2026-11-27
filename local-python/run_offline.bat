@echo off
cd /d "%~dp0"

if exist wheels (
    pip install --user --no-index --find-links=wheels -r requirements.txt
) else (
    pip install --user -r requirements.txt
)
python server.py
pause
