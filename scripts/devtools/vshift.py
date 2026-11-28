"""vshift.py <실제.png> <우리.png> [y0 y1] : 같은 화면을 찍은 두 캡처의 세로 어긋남(기기 px)을 행 밝기 프로필로 잰다.
출력 값 s 만큼 우리 쪽을 더 밀면(scrollBy(0, s / 3)) 실제와 겹친다. 스크롤되는 화면을 겹쳐 비교할 때 (2026-11-28)."""
import sys
import numpy as np
from PIL import Image
r = np.asarray(Image.open(sys.argv[1]).convert('L')).astype(float)
o = np.asarray(Image.open(sys.argv[2]).convert('L')).astype(float)
y0, y1 = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (450, 2350)
pr = r[:, 60:1020].mean(axis=1); po = o[:, 60:1020].mean(axis=1)
M = 200
best = min(range(-M, M + 1), key=lambda s: np.abs(pr[y0 + M:y1 - M] - po[y0 + M + s:y1 - M + s]).mean())
print(best)
