@echo off
REM PDF 智能合并器 - Windows 启动脚本
REM 使用自动关闭服务器，关闭浏览器即停止服务

cd /d "%~dp0"

echo 🚀 PDF 智能合并器正在启动...

REM 启动自动关闭服务器
python server.py
