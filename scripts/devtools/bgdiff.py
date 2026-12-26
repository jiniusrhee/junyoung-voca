# bgdiff.py <real> <ours> : 바탕색(칸마다의 최빈색)이 다른 곳을 줄 띠로 묶어 보여 준다 — 글자 · 그림이 아니라 면의 색 차이를 찾는다
import sys
from PIL import Image
import numpy as np
a=np.asarray(Image.open(sys.argv[1]+'.png').convert('RGB'),dtype=int); b=np.asarray(Image.open(sys.argv[2]+'.png').convert('RGB'),dtype=int)
B=24
res={}
for y in range(0,2590,B):
    for x in range(0,1080,B):
        pa=a[y:y+B,x:x+B].reshape(-1,3); pb=b[y:y+B,x:x+B].reshape(-1,3)
        ka,ca=np.unique(pa,axis=0,return_counts=True); kb,cb=np.unique(pb,axis=0,return_counts=True)
        if ca.max()<B*B*0.6 or cb.max()<B*B*0.6: continue
        ma=ka[ca.argmax()]; mb=kb[cb.argmax()]
        if np.abs(ma-mb).max()>=2: res.setdefault(y,[]).append((x,tuple(int(v) for v in ma),tuple(int(v) for v in mb)))
prev=None
for y in sorted(res):
    r=res[y]; key=(r[0][1],r[0][2],len(r))
    if key!=prev: print(y, 'n=%d'%len(r), 'x%d..%d'%(r[0][0],r[-1][0]+B), 'real',r[0][1],'ours',r[0][2]); prev=key
