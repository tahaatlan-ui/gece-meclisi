# Ekrandaki yazıyı bulup dokunur: dokun.py dokun "Metin" | dokun.py yaz "İpucu" değer
import re, subprocess, sys, time
def adb(*a): return subprocess.run(['adb', 'shell', *a], capture_output=True, text=True).stdout
mode, label = sys.argv[1], sys.argv[2]
adb('uiautomator', 'dump', '/sdcard/u.xml')
xml = adb('cat', '/sdcard/u.xml')
for node in re.findall(r'<node [^>]*>', xml):
    if f'text="{label}"' in node or f'content-desc="{label}"' in node or f'hint="{label}"' in node:
        x1, y1, x2, y2 = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', node).groups())
        adb('input', 'tap', str((x1 + x2) // 2), str((y1 + y2) // 2))
        break
else:
    print('::warning::bulunamadi', label, re.findall(r'text="([^"]+)"', xml)[:20])
    sys.exit(0)
if mode == 'yaz':
    time.sleep(1); adb('input', 'text', sys.argv[3]); time.sleep(1); adb('input', 'keyevent', '4'); time.sleep(1)
