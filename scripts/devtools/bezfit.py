# bezfit.py <dense path txt> <corner list "x,y x,y …"> : 촘촘한 윤곽(M…L…Z)을 모서리에서 끊어 구간마다 3차 베지어 하나로 맞춘다(끝점 고정, 최소제곱 + 매개변수 다시 잡기).
import sys, re
import numpy as np
pts=np.array([[float(a),float(b)] for a,b in re.findall(r'([-\d.]+) ([-\d.]+)',open(sys.argv[1]).read())])
corners=[tuple(float(v) for v in c.split(',')) for c in sys.argv[2].split()]
idx=[int(np.argmin(((pts-np.array(c))**2).sum(axis=1))) for c in corners]
n=len(pts)
def seg(i,j):
    return pts[i:j+1] if j>=i else np.concatenate([pts[i:],pts[:j+1]])
def fit(P):
    if len(P)<4: return None
    d=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(P,axis=0).T))]); t=d/d[-1]
    p0,p3=P[0],P[-1]
    for _ in range(30):
        b0=(1-t)**3; b1=3*(1-t)**2*t; b2=3*(1-t)*t**2; b3=t**3
        A=np.stack([b1,b2],axis=1); R=P-np.outer(b0,p0)-np.outer(b3,p3)
        C,*_=np.linalg.lstsq(A,R,rcond=None); p1,p2=C
        # 매개변수 다시 잡기(뉴턴 한 걸음)
        B=np.outer(b0,p0)+np.outer(b1,p1)+np.outer(b2,p2)+np.outer(b3,p3)
        d1=3*np.outer((1-t)**2,p1-p0)+6*np.outer((1-t)*t,p2-p1)+3*np.outer(t**2,p3-p2)
        d2=6*np.outer(1-t,p2-2*p1+p0)+6*np.outer(t,p3-2*p2+p1)
        num=((B-P)*d1).sum(axis=1); den=(d1**2).sum(axis=1)+((B-P)*d2).sum(axis=1)
        t=np.clip(t-num/np.where(np.abs(den)<1e-9,1e-9,den),0,1); t[0]=0; t[-1]=1
    err=np.hypot(*(B-P).T)
    return p1,p2,err.max(),err.mean()
f=lambda v:(f'{v:.2f}'.rstrip('0').rstrip('.'))
out=f'M{f(pts[idx[0]][0])} {f(pts[idx[0]][1])}'
for k in range(len(idx)):
    i=idx[k]; j=idx[(k+1)%len(idx)]
    P=seg(i,j); r=fit(P)
    e=P[-1]
    if r is None or len(P)<6:
        out+=f'L{f(e[0])} {f(e[1])}'; print(f'  구간 {k}: 점 {len(P)} → 직선'); continue
    p1,p2,mx,mn=r
    out+=f'C{f(p1[0])} {f(p1[1])} {f(p2[0])} {f(p2[1])} {f(e[0])} {f(e[1])}'
    print(f'  구간 {k}: 점 {len(P)}  최대 오차 {mx:.2f}  평균 {mn:.2f}')
print(out+'Z')
