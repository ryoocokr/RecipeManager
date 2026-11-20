@echo off
mkdir wheels 2>nul
pip download -r requirements.txt -d wheels
echo Wheels download completed. Copy this entire folder to your offline PC.
pause
