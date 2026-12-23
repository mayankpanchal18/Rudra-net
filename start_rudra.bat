@echo off
title Rudra-Net Launcher (Dunesday 2026)
echo Starting Rudra-Net Backend (FastAPI)...
start "Rudra-Net Backend" cmd /k "cd /d %~dp0backend && .venv\Scripts\uvicorn.exe main:app --host 127.0.0.1 --port 8000 --reload"
echo Starting Rudra-Net Frontend (Vite + React)...
start "Rudra-Net Frontend" cmd /k "cd /d %~dp0frontend && npm.cmd run dev"
echo Both servers launched! Open http://localhost:5173 in your browser.
