@echo off
chcp 65001 >nul
title Piano Jonny — Запуск
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [Ошибка] Node.js не найден! Установите Node.js с https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Устанавливаю зависимости первый раз...
  call npm install
)

echo Запускаю Piano Jonny...
echo Откройте в Google Chrome или Edge (для поддержки Launchkey по Web MIDI).
call npm run dev
pause
