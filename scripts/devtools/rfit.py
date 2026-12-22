# rfit.py <name> <tl|tr|bl|br> <x0> <y0> <size> <in r,g,b> [rmin rmax] : 둥근 모서리의 반지름을 덮임 비율로 맞춘다(바깥 색은 픽셀마다 달라도 됨: 안쪽 색과의 거리로 덮임을 어림)
import sys,os,numpy as np
from PIL import Image
S=os.environ['SP']+'/phone/'
n,c=sys.argv[1],sys.argv[2]; x0,y0=float(sys.argv[3]),float(sys.argv[4]); sz=int(sys.argv[5]); ins=np.array([float(v) for v in sys.argv[6].split(',')])
r0,r1=(float(sys.argv[7]),float(sys.argv[8])) if len(sys.argv)>8 else (3,45)
im=np.asarray(Image.open(S+n+'.png').convert('RGB')).astype(float)
sx=1 if c[1]=='l' else -1; sy=1 if c[0]=='t' else -1
K=8
best=None
# 덮임 추정: 바깥 색 = 모서리 꼭짓점 바깥쪽 대각 픽셀들의 중앙값
ix=int(np.floor(x0)); iy=int(np.floor(y0))
xs=np.arange(ix-2,ix+sz) if sx>0 else np.arange(ix-sz,ix+2)
ys=np.arange(iy-2,iy+sz) if sy>0 else np.arange(iy-sz,iy+2)
patch=im[np.ix_(ys,xs)]
out=patch[0 if sy>0 else -1, 0 if sx>0 else -1]
v=ins-out; cov=np.clip(((patch-out)@v)/(v@v),0,1)
for r in np.arange(r0,r1+0.01,0.25):
    # 초과표본으로 둥근 모서리의 덮임
    gx=(np.arange(len(xs)*K)+.5)/K+xs[0]; gy=(np.arange(len(ys)*K)+.5)/K+ys[0]
    X,Y=np.meshgrid(gx,gy)
    dx=(X-x0)*sx; dy=(Y-y0)*sy
    inside=(dx>=0)&(dy>=0)&~((dx<r)&(dy<r)&((dx-r)**2+(dy-r)**2>r*r))
    m=inside.reshape(len(ys),K,len(xs),K).mean((1,3))
    e=((m-cov)**2).sum()
    if best is None or e<best[0]: best=(e,r)
print(n,c,'r = %.2f px (%.3f css)  err %.3f'%(best[1],best[1]/3,best[0]))
