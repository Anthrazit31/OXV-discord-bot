@echo off
title Node.js Proje Baslatici
:start
echo Bot baslatiliyor...
node index.js
echo Bot kapandi. 2 saniye icinde yeniden baslatiliyor...
timeout /t 2 /nobreak
goto start
pause