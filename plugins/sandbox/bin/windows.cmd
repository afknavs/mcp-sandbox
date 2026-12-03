@echo off
setlocal DisableDelayedExpansion
set "runtime="
call :try "%CODEX_MCP_NODE_PATH%"
call :try "%CODEX_BROWSER_USE_NODE_PATH%"
if defined CODEX_ELECTRON_RESOURCES_PATH call :try "%CODEX_ELECTRON_RESOURCES_PATH%\cua_node\bin\node.exe"
if defined CODEX_CLI_PATH for %%F in ("%CODEX_CLI_PATH%") do call :try "%%~dpFcua_node\bin\node.exe"
if defined XDG_CACHE_HOME call :try "%XDG_CACHE_HOME%\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if defined USERPROFILE call :try "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if defined LOCALAPPDATA for /d %%D in ("%LOCALAPPDATA%\OpenAI\Codex\runtimes\cua_node\*") do call :try "%%~D\bin\node.exe"
for %%F in (node.exe) do call :try "%%~$PATH:F"
if defined ProgramFiles call :try "%ProgramFiles%\nodejs\node.exe"
if not defined runtime for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "Get-AppxPackage -Name OpenAI.* | ForEach-Object { Get-ChildItem -LiteralPath $_.InstallLocation -Recurse -File -Filter node.exe -ErrorAction SilentlyContinue } | Select-Object -First 1 -ExpandProperty FullName"`) do call :try "%%P"
if defined runtime goto run
echo Sandbox could not find Node.js 18 or newer for the live window. Use the offline preview. 1>&2
exit /b 127
:try
if defined runtime exit /b
if "%~1"=="" exit /b
if not exist "%~1" exit /b
"%~1" -e "process.exit(Number(process.versions.node.split('.')[0]) >= 18 ? 0 : 1)" 2>nul
if not errorlevel 1 set "runtime=%~1"
exit /b
:run
"%runtime%" "%~dp0..\server\stdio.mjs" %*
exit /b %errorlevel%
