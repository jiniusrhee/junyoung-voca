"""outline.py <name> x,y,w,h(css) [thr] : rows of device px where pixel differs from bg (corner colour); prints row: x0..x1 (device px rel to box) + mean colour"""
import sys, numpy as np
from PIL import Image
S='C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
im=np.asarray(Image.open(S+sys.argv[1]+'.png').convert('RGB')).astype(int)
x,y,w,h=[round(float(v)*3) for v in sys.argv[2].split(',')]
thr=int(sys.argv[3]) if len(sys.argv)>3 else 40
reg=im[y:y+h,x:x+w]; bg=reg[0,0]
m=np.abs(reg-bg).max(axis=2)>thr
for r in range(h):
    xs=np.nonzero(m[r])[0]
    if len(xs)==0: continue
    # runs
    runs=[]; s=xs[0]; p=xs[0]
    for v in xs[1:]:
        if v!=p+1: runs.append((s,p)); s=v
        p=v
    runs.append((s,p))
    c=reg[r][m[r]].mean(axis=0)
    print(f'{r:3d} ' + ' '.join(f'{a}-{b}' for a,b in runs) + '   #%02x%02x%02x'%tuple(int(v) for v in c))
