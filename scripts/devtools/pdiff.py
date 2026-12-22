# pdiff.py <a.png> <b.png> [y0 y1] : 두 캡처의 다른 픽셀 수와 다른 곳의 상자(덩어리별)
import sys
import numpy as np
from PIL import Image
a=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(int); b=np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(int)
h=min(a.shape[0],b.shape[0]); a=a[:h]; b=b[:h]
y0=int(sys.argv[3]) if len(sys.argv)>3 else 0; y1=int(sys.argv[4]) if len(sys.argv)>4 else h
d=np.abs(a-b).max(axis=2); d[:y0]=0; d[y1:]=0
thr=int(sys.argv[5]) if len(sys.argv)>5 else 0
m=d>thr
print('다른 픽셀',int(m.sum()),'최대 차',int(d.max()))
if m.sum():
    import cv2
    n,lab,st,_=cv2.connectedComponentsWithStats(cv2.dilate(m.astype(np.uint8),np.ones((9,9),np.uint8)))
    rows=sorted([(int(st[i,4]),tuple(int(v) for v in st[i,:4])) for i in range(1,n)],reverse=True)[:14]
    for area,(x,y,w,hh) in rows:
        sub=d[y:y+hh,x:x+w]; print(f'  x {x}~{x+w} y {y}~{y+hh}  픽셀 {int((sub>thr).sum())} 최대 {int(sub.max())}')
