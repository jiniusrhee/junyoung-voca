"""valign.py <real> <ours long> [y0 y1] : 실제 캡처의 가운데 띠가 우리 긴 캡처의 어디에 있는지 찾아 세로 어긋남(dy: ours_y = real_y + dy)을 낸다."""
import sys
import numpy as np, cv2
from PIL import Image
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from inkbox import S
sp=S[:-len('/phone/')]  # 캡처 폴더(phone/)의 위 — inkbox.py 한 군데서 정한다
a=np.asarray(Image.open(f'{sp}/phone/{sys.argv[1]}.png').convert('L')).astype(np.float32)
b=np.asarray(Image.open(f'{sp}/phone/{sys.argv[2]}.png').convert('L')).astype(np.float32)
y0,y1=(int(sys.argv[3]),int(sys.argv[4])) if len(sys.argv)>4 else (700,1500)
t=a[y0:y1,80:1000]
r=cv2.matchTemplate(b[:,80:1000],t,cv2.TM_SQDIFF)
y=int(np.argmin(r[:,0])); print(sys.argv[1],'dy',y-y0,'score',round(float(r[y,0])/t.size,2))
