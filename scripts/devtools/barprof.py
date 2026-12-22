# barprof.py <out.npy> name… : 음성 모드 아래 막대의 윗변을 칸(x)마다 소수 px 로 읽는다(여러 캡처의 가운데값). 막대색 #252627.
#   위에서 아래로 훑어 막대색이 8줄 이어지는 첫 자리를 찾고, 그 위 석 줄의 섞인 몫을 뺀다. 원반(가운데 540, 2221 · 반지름 166) 안은 건너뛴다.
import sys,os,warnings
import numpy as np
from PIL import Image
warnings.simplefilter('ignore')
S=os.environ['SP']+'/phone/'
BAR=np.array([37,38,39],float)
def prof(name):
    a=np.asarray(Image.open(S+name+'.png').convert('RGB')).astype(float)
    out=np.full(1080,np.nan)
    for x in range(1080):
        dx=x+0.5-540
        ys=2290
        if abs(dx)<172: ys=max(ys,int(2221+np.sqrt(max(0,172**2-dx*dx)))+2)
        col=a[ys-6:2520,x]; isb=np.abs(col-BAR).max(axis=1)<=3
        yb=None
        for i in range(6,len(col)-8):
            if isb[i:i+8].all(): yb=i; break
        if yb is None: continue
        if isb[yb-6:yb].any(): continue      # 바로 위에 고리 · 다른 막대색이 끼어 있다
        bg=col[yb-5]; dv=bg-BAR; den=(dv*dv).sum()
        if den<900: continue
        cov=0.0
        for k in (1,2,3):
            c=((bg-col[yb-k])*dv).sum()/den; cov+=min(1,max(0,c))
        out[x]=ys-6+yb-cov
    return out
if __name__=='__main__':
    names=sys.argv[2:]
    P=np.array([prof(n) for n in names])
    med=np.nanmedian(P,axis=0); sd=np.nanstd(P,axis=0)
    np.save(sys.argv[1],med)
    print('읽은 칸',int(np.isfinite(med).sum()),'/ 1080, 캡처 사이 흩어짐의 최대',round(float(np.nanmax(sd)),2))
