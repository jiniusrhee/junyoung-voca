# inkstat.py <x0,y0,x1,y1> name… : 그 영역에서 바탕과 다른 잉크의 상자 · 넓이(덮임의 합) · 무게중심 · 가장 짙은 색
import sys,os
import numpy as np
from PIL import Image
S=os.environ['SP']+'/phone/'
x0,y0,x1,y1=[int(v) for v in sys.argv[1].split(',')]
for name in sys.argv[2:]:
    a=np.asarray(Image.open(S+name+'.png').convert('RGB')).astype(int)
    sub=a[y0:y1,x0:x1]; bg=np.median(sub.reshape(-1,3),axis=0)
    d=np.abs(sub-bg).sum(axis=2); m=d>45
    if not m.any(): print(name,'잉크 없음'); continue
    ys,xs=np.nonzero(m); far=sub[d>=d.max()*0.9].mean(axis=0); cov=d/d.max()
    cx=(cov.sum(axis=0)*np.arange(x1-x0)).sum()/cov.sum()+x0; cy=(cov.sum(axis=1)*np.arange(y1-y0)).sum()/cov.sum()+y0
    print(f'{name:14s} x {x0+xs.min()}~{x0+xs.max()} y {y0+ys.min()}~{y0+ys.max()}  넓이 {cov.sum():.1f}  가운데 ({cx:.2f}, {cy:.2f})  색 {tuple(int(v) for v in far)}  바탕 {tuple(int(v) for v in bg)}')
