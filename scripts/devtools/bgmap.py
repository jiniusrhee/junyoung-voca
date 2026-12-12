"""bgmap.py <capture> y0 y1 sy x0 x1 sx : 바탕(무채색 10~19)의 단계를 한 글자씩 찍는다(8 = #121212). 그림자 윤곽 찾기용."""
import sys, numpy as np
from PIL import Image
S='C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
n=sys.argv[1]; y0,y1,sy,x0,x1,sx=map(int,sys.argv[2:8])
a=np.asarray(Image.open((S+n+'.png') if '/' not in n else n).convert('RGB')).astype(int)
print('      '+''.join(f'{x%1000//100}' for x in range(x0,x1,sx)))
for y in range(y0,min(y1,a.shape[0]),sy):
    row=''
    for x in range(x0,min(x1,a.shape[1]),sx):
        p=a[y,x]
        row+= f'{p[0]-10:1d}' if (p.max()-p.min()<=1 and 10<=p[0]<=19) else '.'
    print(f'{y:5d} {row}')
