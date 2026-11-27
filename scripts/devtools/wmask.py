"""wmask.py <name> x,y,w,h(css) <mode> : mode white|dark|col:rrggbb:tol → rows (device px rel.) with runs of matching pixels"""
import sys, numpy as np
from PIL import Image
S='C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
im=np.asarray(Image.open(S+sys.argv[1]+'.png').convert('RGB')).astype(int)
x,y,w,h=[round(float(v)*3) for v in sys.argv[2].split(',')]
mode=sys.argv[3]
reg=im[y:y+h,x:x+w]
if mode=='white': m=reg.min(axis=2)>200
elif mode.startswith('col:'):
    _,c,t=mode.split(':'); c=[int(c[i:i+2],16) for i in (0,2,4)]; m=np.abs(reg-np.array(c)).max(axis=2)<=int(t)
else: m=reg.max(axis=2)<60
for r in range(h):
    xs=np.nonzero(m[r])[0]
    if len(xs)==0: continue
    runs=[]; s=xs[0]; p=xs[0]
    for v in xs[1:]:
        if v!=p+1: runs.append((s,p)); s=v
        p=v
    runs.append((s,p))
    print(f'{r:3d} ' + ' '.join(f'{a}-{b}' for a,b in runs))
