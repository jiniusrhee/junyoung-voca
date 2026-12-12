"""subedge.py <캡처 이름>… : 학습 통계 막대 그림에서 조각(금 · 파랑 · 보라 · 빈 날 회색)의 가장자리를 덮임 비율로 소수점 기기 px 까지 잰다.
막대의 왼쪽 · 폭 · 간격을 직선에 맞추고, 막대마다 조각의 위 · 아래 끝을 찍는다. import 해서 vsegs · hsegs 만 써도 된다."""
import numpy as np
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from inkbox import load
BG=np.array([36,38,41.])
COLS={'G':np.array([222,191,131.]),'B':np.array([133,189,239.]),'P':np.array([160,121,222.]),'S':np.array([54,56,59.])}
def cover(px,col): 
    d=col-BG; return float(np.clip(((px-BG)*d).sum()/(d*d).sum(),0,1))
def classify(px):
    best=None
    for k,c in COLS.items():
        e=np.abs(px-c).max()
        if e<6: return k
    return None
def vsegs(a,x,y0=1480,y1=1832):
    """세로로: [(top,bottom,kind)] 소수점"""
    out=[]; y=y0
    while y<y1:
        k=classify(a[y,x])
        if k:
            j=y
            while j+1<y1 and classify(a[j+1,x])==k: j+=1
            top=y-cover(a[y-1,x],COLS[k]); bot=j+1+cover(a[j+1,x],COLS[k])
            out.append((round(top,2),round(bot,2),k)); y=j+1
        else: y+=1
    return out
def hsegs(a,y,x0=100,x1=1000):
    out=[]; x=x0
    while x<x1:
        k=classify(a[y,x])
        if k:
            j=x
            while j+1<x1 and classify(a[y,j+1])==k: j+=1
            l=x-cover(a[y,x-1],COLS[k]); r=j+1+cover(a[y,j+1],COLS[k])
            out.append((round(l,2),round(r,2),k)); x=j+1
        else: x+=1
    return out
if __name__=='__main__':
    for n in sys.argv[1:]:
        a=load(n); print('==',n)
        hs=hsegs(a,1815); print(' bars at y1815:',[(l,r) for l,r,k in hs])
        ls=np.array([l for l,r,k in hs]); rs=np.array([r for l,r,k in hs]); i=np.arange(len(ls))
        if len(ls)>1:
            p=np.polyfit(i,ls,1); q=np.polyfit(i,rs,1); print('  left = %.3f + %.4f i (resid %.2f) ; right = %.3f + %.4f i ; w mean %.3f'%(p[1],p[0],np.abs(np.polyval(p,i)-ls).max(),q[1],q[0],(rs-ls).mean()))
        for l,r,k in hs:
            # sample a column away from the dot/line: 6 px inside the left edge
            x=int(l)+7; print('  x',x, vsegs(a,x))
