# Packaging & Usage Guide

## 1. Windows (Creating a standalone .exe)
To package this application as a single executable file for Windows, follow these steps:

### Prerequisites
1.  Install **Python 3.x** from [python.org](https://www.python.org/downloads/).
2.  Open Command Prompt (cmd) or PowerShell.
3.  Install PyInstaller:
    ```bash
    pip install pyinstaller
    ```

### Building the Executable
1.  Navigate to the project folder:
    ```bash
    cd path\to\pdfTool
    ```
2.  Run the build command:
    ```bash
    pyinstaller --noconfirm --onefile --windowed --name "PDFmerger" ^
    --add-data "index.html;." ^
    --add-data "js;js" ^
    --add-data "css;css" ^
    server.py
    ```
    *(Note: On PowerShell, replace `^` with `` ` ``)*

3.  The executable will be created in the `dist` folder: `dist\PDFmerger.exe`.
4.  You can now copy `PDFmerger.exe` to any Windows computer and run it without needing Python installed.

---

## 2. iOS (iPhone/iPad)
Since iOS does not run `.exe` or Python scripts natively, you should use this tool as a **Web App**.

### Method 1: Local Network Access (Recommended)
1.  Run the tool on your PC/Mac (`python server.py` or the `.exe`).
2.  Ensure your iPhone is connected to the **same Wi-Fi network**.
3.  Note the **IP Address** shown in the terminal (e.g., `http://192.168.1.5:8888`).
4.  Open **Safari** on your iPhone and enter that address.
5.  **Add to Home Screen**:
    - Tap the "Share" button (box with arrow).
    - Scroll down and tap "Add to Home Screen".
    - Name it "PDFmerger".
6.  It will now launch like a full-screen app.

### Method 2: Offline Usage (Static)
This tool is built with client-side technologies. If you want to use it offline on iPad:
1.  You would need a specialized app like "Koder" or "Pythonista" to run the local server, OR
2.  Host the files on a static website (like GitHub Pages). Then you can access it anywhere (requires internet to load initially, but works offline afterwards if cached).

## 3. macOS
1.  You can create a clickable command file:
    - Currently `start.command` is provided.
    - Double-click `start.command` to launch.
