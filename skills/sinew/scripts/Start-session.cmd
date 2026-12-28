@echo off
title Pain Atlas session
node "%~dp0session-host.cjs" --open
if errorlevel 1 pause
