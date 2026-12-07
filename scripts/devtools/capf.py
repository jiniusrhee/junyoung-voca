"""cap.py <이름>: 지금 연결된 기기(ANDROID_SERIAL)의 화면을 scratchpad phone/<이름>.png 로 저장한다 (원본 해상도, 플립 1080x2636)."""
import sys as _sys; _sys.stdout.reconfigure(encoding='utf-8', errors='replace')
import sys, subprocess, os
adb = os.path.join(os.environ['LOCALAPPDATA'], 'Android', 'platform-tools', 'adb.exe')
S = os.environ.get('CAP_DIR') or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'phone')
os.makedirs(S, exist_ok=True)
name = sys.argv[1]
png = subprocess.run([adb, 'exec-out', 'screencap', '-p'], capture_output=True, check=True).stdout
if len(png) < 1000:
    print('capture failed', len(png)); sys.exit(1)
open(os.path.join(S, name + '.png'), 'wb').write(png)
print(name, len(png))
