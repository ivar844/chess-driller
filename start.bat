@echo off
cd /d "%~dp0"
echo Raesi Skakbyrjanir (http://localhost:5173) ...
start "" http://localhost:5173
npm run dev
