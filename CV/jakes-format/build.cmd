@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if exist "%LOCALAPPDATA%\Programs\TinyTeX\bin\windows\pdflatex.exe" set "PATH=%LOCALAPPDATA%\Programs\TinyTeX\bin\windows;%PATH%"
if not exist build mkdir build || exit /b 1
for %%i in (1 2) do (
    pdflatex -no-shell-escape -halt-on-error -interaction=nonstopmode -file-line-error -output-directory=build resume.tex
    if errorlevel 1 goto failed
)
move /y "build\resume.pdf" "..\seongwon-resume.pdf" >nul || exit /b 1
echo Built "..\seongwon-resume.pdf"
exit /b 0

:failed
exit /b 1
