@echo off
cd /d "%~dp0"
echo Still speed reader - local preview
echo Open http://127.0.0.1:5173 in your browser.
echo Keep this window open while reading. Press Ctrl+C to stop.
python -m http.server 5173 --bind 127.0.0.1
pause
