#!/usr/bin/env python3
"""
PDFmerger - 自动关闭服务器
当浏览器关闭时，服务器会自动退出
"""

import asyncio
import http.server
import os
import signal
import socketserver
import sys
import threading
import time
from pathlib import Path

# 配置
PORT = 8888
HEARTBEAT_TIMEOUT = 5  # 秒
CHECK_INTERVAL = 1     # 秒

# 全局状态
last_heartbeat = time.time()
server_running = True
ws_connected = False

class QuietHTTPHandler(http.server.SimpleHTTPRequestHandler):
    """静默的 HTTP 处理器，减少日志输出"""
    
    def log_message(self, format, *args):
        # 只记录非资源请求
        try:
            msg = format % args if args else format
            if isinstance(msg, str) and not any(ext in msg for ext in ['.js', '.css', '.png', '.jpg', '.woff', '.ico', 'heartbeat']):
                sys.stderr.write("%s - - [%s] %s\n" %
                                (self.address_string(),
                                 self.log_date_time_string(),
                                 msg))
        except:
            pass  # 静默处理日志错误
    
    def do_GET(self):
        global last_heartbeat
        
        # 心跳检查端点
        if self.path == '/heartbeat':
            last_heartbeat = time.time()
            self.send_response(200)
            self.send_header('Content-type', 'text/plain')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(b'ok')
            return
        
        # 更新心跳时间（任何请求都视为活跃）
        last_heartbeat = time.time()
        
        # 默认处理
        super().do_GET()

def check_heartbeat():
    """检查心跳，超时则关闭服务器"""
    global server_running
    
    while server_running:
        time.sleep(CHECK_INTERVAL)
        elapsed = time.time() - last_heartbeat
        
        if elapsed > HEARTBEAT_TIMEOUT:
            print("\n🔴 浏览器已关闭，正在停止服务器...")
            server_running = False
            # 发送 SIGINT 信号给主进程
            os.kill(os.getpid(), signal.SIGINT)
            break

def find_available_port(start_port):
    """找到可用端口"""
    import socket
    port = start_port
    while port < start_port + 100:
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                s.bind(('', port))
                return port
        except OSError:
            port += 1
    return start_port

def main():
    global last_heartbeat, PORT
    
    # 切换到脚本所在目录
    script_dir = Path(__file__).parent
    os.chdir(script_dir)
    
    # 找到可用端口
    PORT = find_available_port(PORT)
    
    # 创建服务器
    handler = QuietHTTPHandler
    
    with socketserver.TCPServer(("", PORT), handler) as httpd:
        print(f"🚀 PDFmerger 已启动")
        print(f"📍 访问地址: http://localhost:{PORT}")
        print(f"✨ 关闭浏览器标签页将自动停止服务器")
        print("")
        
        # 初始化心跳时间
        last_heartbeat = time.time()
        
        # 启动心跳检查线程
        heartbeat_thread = threading.Thread(target=check_heartbeat, daemon=True)
        heartbeat_thread.start()
        
        # 打开浏览器
        def open_browser():
            time.sleep(1)
            import webbrowser
            webbrowser.open(f"http://localhost:{PORT}")
        
        browser_thread = threading.Thread(target=open_browser, daemon=True)
        browser_thread.start()
        
        # 设置信号处理
        def signal_handler(sig, frame):
            print("\n👋 服务器已停止")
            httpd.shutdown()
            sys.exit(0)
        
        signal.signal(signal.SIGINT, signal_handler)
        signal.signal(signal.SIGTERM, signal_handler)
        
        # 启动服务
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__ == '__main__':
    main()
