"""inkbox.py: 영역 안에서 바탕색과 다른 픽셀의 상자를 부분 px 로 잰다. import 해서 쓴다."""
import numpy as np
from PIL import Image
S='C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
_c={}
def load(n):
    if n not in _c: _c[n]=np.asarray(Image.open(S+n+'.png').convert('RGB')).astype(float)
    return _c[n]
def box(n,reg,bg=None,thr=0.5):
    """reg=(x0,y0,x1,y1) 기기 px. 바탕은 영역 네 귀의 중앙값. 가장 진한 잉크를 1 로 보고 행·열의 최대 덮임이 thr 를 넘는 범위(부분 px 보간)."""
    a=load(n); x0,y0,x1,y1=reg
    r=a[y0:y1,x0:x1]
    if bg is None:
        cs=np.array([r[0,0],r[0,-1],r[-1,0],r[-1,-1]]); bg=np.median(cs,axis=0)
    d=np.abs(r-np.array(bg)).max(axis=2)
    m=d.max()
    if m<12: return None
    c=d/m
    def span(v):
        idx=np.where(v>=thr)[0]
        if len(idx)==0: return (None,None)
        i=idx[0]; j=idx[-1]
        lo=i - ((v[i]-thr)/(v[i]-v[i-1]) if i>0 and v[i]>v[i-1] else 0)
        hi=j+1 + ((v[j]-thr)/(v[j]-v[j+1]) if j<len(v)-1 and v[j]>v[j+1] else 0)
        return (lo,hi)
    cx=span(c.max(axis=0)); cy=span(c.max(axis=1))
    return (round(x0+cx[0],1),round(y0+cy[0],1),round(x0+cx[1],1),round(y0+cy[1],1))
def cmp(pairs,regs):
    for r,o in pairs:
        print('==',r,o)
        for k,(reg,bg) in regs.items():
            A=box(r,reg,bg); B=box(o,reg,bg)
            if A is None or B is None: print(f'  {k:10s}',A,B); continue
            dd=tuple(round(b-a,1) for a,b in zip(A,B))
            print(f'  {k:10s} real {A}  ours {B}  d {dd}  w {round(A[2]-A[0],1)}/{round(B[2]-B[0],1)} h {round(A[3]-A[1],1)}/{round(B[3]-B[1],1)}')
