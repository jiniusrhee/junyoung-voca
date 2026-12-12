"""shfit.py: 캡처의 바탕 단계(18 - 어두워진 정도)를 둥근 사각형 그림자 모형(자리 · 번짐 · 진하기)에 맞춘다.
   pred = rint(18 - A * gauss(rect)) 를 캡처의 무채색 바탕 픽셀과 비교해 틀린 픽셀 수가 가장 적은 값을 좌표 하강으로 찾는다."""
import sys, numpy as np
from PIL import Image
S='C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
_c={}
def load(n):
    if n not in _c: _c[n]=np.asarray(Image.open(S+n+'.png').convert('RGB')).astype(int)
    return _c[n]
def rrect(H,W,x0,y0,x1,y1,r):
    """둥근 사각형의 덮임(0..1). 가장자리는 거리로 부드럽게(±0.5px)."""
    yy,xx=np.mgrid[0:H,0:W]; yy=yy+0.5; xx=xx+0.5
    r=max(0.0,min(r,(x1-x0)/2,(y1-y0)/2))
    cx=np.clip(xx,x0+r,x1-r); cy=np.clip(yy,y0+r,y1-r)
    d=np.hypot(xx-cx,yy-cy)-r            # 둥근 모서리 · 변 바깥 거리
    inside=(xx>=x0)&(xx<=x1)&(yy>=y0)&(yy<=y1)
    d=np.where(inside&(d<=0), np.maximum(np.maximum(x0-xx,xx-x1),np.maximum(y0-yy,yy-y1)) if r==0 else np.minimum(d,0), d)
    if r>0:
        # 안쪽 거리: 변까지의 거리와 모서리 원까지의 거리 중 큰 것(음수)
        edge=np.maximum(np.maximum(x0-xx,xx-x1),np.maximum(y0-yy,yy-y1))
        corner=np.hypot(xx-cx,yy-cy)-r
        d=np.where((cx!=xx)&(cy!=yy), corner, edge)
    return np.clip(0.5-d,0,1)
def gauss(m,sigma,pad=None):
    if sigma<=0.05: return m
    H,W=m.shape; p=int(4*sigma)+2
    M=np.zeros((H+2*p,W+2*p)); M[p:p+H,p:p+W]=m
    fy=np.fft.fftfreq(M.shape[0])[:,None]; fx=np.fft.rfftfreq(M.shape[1])[None,:]
    T=np.exp(-2*np.pi**2*sigma**2*(fx*fx+fy*fy))
    out=np.fft.irfft2(np.fft.rfft2(M)*T,s=M.shape)
    return out[p:p+H,p:p+W]
def window(name,win):
    a=load(name); x0,y0,x1,y1=win; c=a[y0:y1,x0:x1]
    valid=((c.max(axis=2)-c.min(axis=2))<=1)&(c[...,0]>=10)&(c[...,0]<=19)
    return c[...,0].copy(),valid
def dark(win,rect,r,sigma,A,MRG=120):
    """창 좌표계에서의 어두워짐. rect 는 화면 좌표. 창 밖 MRG 까지 그려서 잘림을 피한다."""
    x0,y0,x1,y1=win; H=y1-y0+2*MRG; W=x1-x0+2*MRG
    m=rrect(H,W,rect[0]-x0+MRG,rect[1]-y0+MRG,rect[2]-x0+MRG,rect[3]-y0+MRG,r)
    return (A*gauss(m,sigma))[MRG:-MRG,MRG:-MRG]
def descend(f,p,steps,rounds=6,verbose=True):
    """p: dict, steps: dict(name -> 처음 걸음). 좌표 하강(걸음을 반씩 줄임)."""
    best=f(p)
    for rd in range(rounds):
        moved=False
        for k in list(steps):
            for sgn in (1,-1):
                while True:
                    q=dict(p); q[k]=p[k]+sgn*steps[k]; v=f(q)
                    if v<best: p,best,moved=q,v,True
                    else: break
        if verbose: print('  round',rd,best,{k:round(v,3) for k,v in p.items()})
        if not moved: steps={k:v/2 for k,v in steps.items()}
    return p,best
