"""tabedge.py <name> : 모드 탭 기둥의 경계. (1) 각 x 에서 탭 색이 바뀌는 y 들 (2) 각 y 에서 오른쪽 끝 x, 왼쪽(카드 본체와의) 경계"""
import sys, numpy as np
from PIL import Image
S='C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
im=np.asarray(Image.open(S+sys.argv[1]+'.png').convert('RGB')).astype(int)
Y0,Y1=190*3,545*3
def cls(p):
    r,g,b=p
    if max(r,g,b)<30: return 'B'
    if max(r,g,b)>120: return 'I'
    if b-r>=8: return 'g'
    if r-g>=12 and r-b>=6 and b>g-4: return 'e'
    if g-b>=7 and g-r>=3: return 't'
    if r-b>=12: return 'l'
    return 'c'
print('top-edge y by x (css):')
for xc in range(304,348,2):
    x=xc*3+1; seq=[]; prev=None
    for y in range(Y0,Y1):
        k=cls(im[y,x])
        if k=='I': continue
        if k!=prev:
            seq.append((k, y/3)); prev=k
    print(xc, ' '.join(f'{k}{y:.1f}' for k,y in seq))
print('right edge x by y:')
out=[]
for yc in range(192,400,4):
    y=yc*3+1; row=im[y]
    xs=[x for x in range(300*3,1080) if max(row[x])>=30]
    out.append(f'{yc}:{(max(xs)+1)/3:.2f}')
print(' '.join(out))
