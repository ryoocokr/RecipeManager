@echo off
chcp 65001 > nul
if not exist wheels mkdir wheels
python -m pip install --upgrade pip
python -m pip download --only-binary=:all: -r requirements.txt -d wheels
if errorlevel 1 (
    python -m pip download -r requirements.txt -d wheels
)
pause