@echo off
setlocal
node "%~dp0bin\openaccio.mjs" %*
set "CODE=%ERRORLEVEL%"
endlocal & exit /b %CODE%
