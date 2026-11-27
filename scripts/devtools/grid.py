"""grid.py <name> x,y,w,h(css) : character grid (device px). '#' grey-light, '+' grey-mid, 'F' light red, 'b' dark red, 'W' white, 'Y' yellow, '.' other"""
import sys, numpy as np
from PIL import Image
S='C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
im=np.asarray(Image.open(S+sys.argv[1]+'.png').convert('RGB')).astype(int)
x,y,w,h=[round(float(v)*3) for v in sys.argv[2].split(',')]
reg=im[y:y+h,x:x+w]
def cls(p):
    r,g,b=p
    if abs(r-g)<12 and abs(g-b)<12:
        return 'W' if r>235 else '#' if r>150 else ('+' if r>90 else '.')
    if r>230 and g>180 and b<120: return 'Y'
    if r>190 and g>85: return 'F'
    if r>150: return 'b'
    return ':' if r>80 else '.'
for r in range(h):
    print('%2d '%r+''.join(cls(reg[r,c]) for c in range(w)))
