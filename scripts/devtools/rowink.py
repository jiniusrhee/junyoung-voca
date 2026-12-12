"""rowink.py <real> <ours> x0 y0 x1 y1 [thr] [gap] : 영역 안의 글자 줄을 찾아 줄마다 낱덩이(가로로 gap 넘게 떨어진 것)의 상자를 양쪽 나란히 적는다."""
import sys
import numpy as np
from PIL import Image
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from inkbox import S
sp=S[:-len('/phone/')]  # 캡처 폴더(phone/)의 위 — inkbox.py 한 군데서 정한다
a,b=sys.argv[1:3]; x0,y0,x1,y1=[int(v) for v in sys.argv[3:7]]
thr=int(sys.argv[7]) if len(sys.argv)>7 else 40; gap=int(sys.argv[8]) if len(sys.argv)>8 else 12
def rows(n):
    I=np.asarray(Image.open(f'{sp}/phone/{n}.png').convert('RGB')).astype(int)[y0:y1,x0:x1]
    bg=np.median(I.reshape(-1,3),0)
    m=np.abs(I-bg).max(-1)>thr
    out=[]; ys=m.any(1); s=None
    for i,v in enumerate(list(ys)+[False]):
        if v and s is None: s=i
        if not v and s is not None:
            if i-s>=6:
                cols=m[s:i].any(0); segs=[]; t=None; last=None
                for j,c in enumerate(list(cols)+[False]):
                    if c:
                        if t is None: t=j
                        last=j
                    elif t is not None and j-last>gap:
                        sub=m[s:i,t:last+1]; yy=np.nonzero(sub.any(1))[0]
                        segs.append((x0+t,int(y0+s+yy[0]),x0+last+1,int(y0+s+yy[-1]+1))); t=None
                out.append(((y0+s,y0+i),segs))
            s=None
    return out
ra,rb=rows(a),rows(b)
for i in range(max(len(ra),len(rb))):
    A=ra[i] if i<len(ra) else None; B=rb[i] if i<len(rb) else None
    print('row',i,'real',A[0] if A else None,'ours',B[0] if B else None)
    na=len(A[1]) if A else 0; nb=len(B[1]) if B else 0
    for j in range(max(na,nb)):
        p=A[1][j] if j<na else None; q=B[1][j] if j<nb else None
        d=tuple(q[k]-p[k] for k in range(4)) if p and q else None
        print('    ',p,q,'d',d, ('w %d/%d h %d/%d'%(p[2]-p[0],q[2]-q[0],p[3]-p[1],q[3]-q[1])) if d else '')
