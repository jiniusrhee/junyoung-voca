"""carddiff.py <real> <ours> [x0 y0 x1 y1]: 두 캡처의 같은 영역을 맞대어 다른 픽셀을 센다(색 차 > 24 · > 60), 다른 곳의 덩어리 상자를 큰 것부터."""
import numpy as np
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from inkbox import load
from PIL import Image
r,o=sys.argv[1],sys.argv[2]
reg=[int(v) for v in sys.argv[3:7]] if len(sys.argv)>=7 else [60,1360,1020,2250]
a=load(r)[reg[1]:reg[3],reg[0]:reg[2]]; b=load(o)[reg[1]:reg[3],reg[0]:reg[2]]
d=np.abs(a-b).max(axis=2)
print(r,o,'px',d.size,'>24:',int((d>24).sum()),'>60:',int((d>60).sum()),'mean',round(float(d.mean()),3))
# blobs by coarse grid
g=16; H,W=d.shape; cells=[]
for y in range(0,H,g):
    for x in range(0,W,g):
        c=int((d[y:y+g,x:x+g]>40).sum())
        if c>=6: cells.append((c,reg[0]+x,reg[1]+y))
cells.sort(reverse=True)
print(' worst cells (count,x,y):',cells[:14])
m=(np.clip(d*3,0,255)).astype(np.uint8); from inkbox import S
Image.fromarray(m).save(S+'diff_'+o+'.png')
