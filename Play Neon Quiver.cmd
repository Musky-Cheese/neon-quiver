@echo off
setlocal
cd /d "%~dp0"
python play-local.py
if errorlevel 1 pause
