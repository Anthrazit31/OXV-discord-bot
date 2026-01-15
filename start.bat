@echo off
title OX Roleplay Bot
cls
echo ---------------------------------------------------
echo     OX Roleplay Bot Baslatiliyor...
echo ---------------------------------------------------
echo.
:start
node .
echo.
echo ---------------------------------------------------
echo     Bot Kapandi! 5 saniye icinde yeniden baslatiliyor...
echo ---------------------------------------------------
timeout /t 5
goto start
pause
