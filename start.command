#!/bin/bash
# PDF 智能合并器 - macOS 启动脚本
# 使用自动关闭服务器，关闭浏览器即停止服务

cd "$(dirname "$0")"

echo "🚀 PDF 智能合并器正在启动..."

# 启动自动关闭服务器
python3 server.py
