@echo off
setlocal
title Grand Prix Dynasty - giant test
cd /d "%~dp0"
set "RESULTS=giant-test-results"
set "LAST=%RESULTS%\last-run.cmd"

where node >nul 2>nul || (echo Node.js is not installed. Get it from https://nodejs.org & pause & exit /b 1)
if not exist "node_modules" (echo Run "npm install" in this folder first. & pause & exit /b 1)

echo.
echo  GIANT TEST: the computer plays whole careers and reports how they turn out
echo.
echo   1. Quick    33 careers of  5 seasons, about  2 minutes
echo   2. Normal   66 careers of 15 seasons, about 10 minutes
echo   3. Big     330 careers of 15 seasons, about 50 minutes
echo   4. Continue the last run, if you stopped it halfway
echo   5. Open the last report
echo.
set "CHOICE="
set /p "CHOICE=Type a number and press Enter: "

if "%CHOICE%"=="1" (set "CAREERS=33" & set "SEASONS=5" & goto new)
if "%CHOICE%"=="2" (set "CAREERS=66" & set "SEASONS=15" & goto new)
if "%CHOICE%"=="3" (set "CAREERS=330" & set "SEASONS=15" & goto new)
if "%CHOICE%"=="4" goto last
if "%CHOICE%"=="5" goto last
echo That is not one of the choices.
pause
exit /b 1

:new
for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HH-mm-ss"') do set "RUN=%RESULTS%\%%d"
if not exist "%RESULTS%" mkdir "%RESULTS%"
> "%LAST%" echo set "RUN=%RUN%"
>> "%LAST%" echo set "CAREERS=%CAREERS%"
>> "%LAST%" echo set "SEASONS=%SEASONS%"
goto play

:last
if not exist "%LAST%" (echo There is no earlier run yet. & pause & exit /b 1)
call "%LAST%"
if "%CHOICE%"=="5" goto open

:play
set /a WORKERS=NUMBER_OF_PROCESSORS-1
if %WORKERS% lss 1 set WORKERS=1
echo.
echo  Close this window to stop; choice 4 continues later. Do not change the game while it runs.
echo.
node scripts\career-giant-test.cjs --careers %CAREERS% --seasons %SEASONS% --workers %WORKERS% --out "%RUN%"

:open
if not exist "%RUN%\report.txt" (echo The last run has no report yet. Choose 4 to finish it. & pause & exit /b 1)
echo.
echo  The report is in %RUN%\report.txt
start "" notepad "%RUN%\report.txt"
pause
