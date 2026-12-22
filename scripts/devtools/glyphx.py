# glyphx.py <x0,y0,x1,y1> name… : 글줄을 낱자 덩이로 나눠 덩이마다 왼쪽 · 오른쪽 끝(소수 px) · 잉크 양을 캡처별로 나란히 찍는다(이름은 $SP/phone 기준)
import sys,os,numpy as np
from PIL import Image
S=os.environ['SP']+'/phone/'
x0,y0,x1,y1=[int(v) for v in sys.argv[1].split(',')]
for n in sys.argv[2:]:
    a=np.asarray(Image.open(S+n+'.png').convert('RGB')).astype(float)[y0:y1,x0:x1]
    bg=np.median(a.reshape(-1,3),axis=0); d=np.abs(a-bg).sum(2); far=a[d>=d.max()*0.9].mean(0)
    v=far-bg; al=np.clip(((a-bg)@v)/(v@v),0,1)
    col=al.sum(0); on=col>0.15
    out=[]; i=0
    while i<len(col):
        if on[i]:
            j=i
            while j+1<len(col) and on[j+1]: j+=1
            # 가장자리 열의 덮임(가장 짙은 행 기준)으로 소수 자리
            l=i+1-min(1,al[:,i].max()); r=j+min(1,al[:,j].max())
            out.append((x0+l,x0+r,col[i:j+1].sum())); i=j+1
        else: i+=1
    print(f'{n:12s}', ' '.join(f'[{l:.1f}~{r:.1f} {s:.0f}]' for l,r,s in out))
