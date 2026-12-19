"""face.py <이름> x y0 y1 [...] : 단추 면의 위아래 끝을 부분 px 로 (x 열에서, y0..y1 안에서 면 색 = 가운데 픽셀)"""
import os, sys, numpy as np
from PIL import Image
S=os.environ['SP']+'/phone/'
args=sys.argv[1:]
for i in range(0,len(args),4):
    n=args[i]; x=int(args[i+1]); y0=int(args[i+2]); y1=int(args[i+3])
    im=np.asarray(Image.open(S+n+'.png').convert('RGB')).astype(float)
    col=im[y0:y1,x]; ym=(y1-y0)//2
    face=col[ym]
    d=np.abs(col-face).sum(1)
    ys=np.nonzero(d<6)[0]
    # 가운데에서 이어지는 구간만
    a=ym
    while a-1>=0 and d[a-1]<6: a-=1
    b=ym
    while b+1<len(d) and d[b+1]<6: b+=1
    top=a+y0; bot=b+y0
    bgc=im[top-5,x]; lip=im[bot+7,x]
    mt=((im[top-1,x]-bgc)@(face-bgc))/((face-bgc)@(face-bgc)+1e-9)
    mb=((im[bot+1,x]-lip)@(face-lip))/((face-lip)@(face-lip)+1e-9)
    # 턱 아래 끝
    c2=im[bot+2:bot+40,x]; dl=np.abs(c2-lip).sum(1); e=0
    while e+1<len(dl) and dl[e+1]<6: e+=1
    lb=bot+2+e
    under=im[lb+6,x]
    ml=((im[lb+1,x]-under)@(lip-under))/((lip-under)@(lip-under)+1e-9)
    print('%s 면 %.2f ~ %.2f (높이 %.2f, 가운데 %.2f)  턱 아래 끝 %.2f  면 %s 턱 %s'%(n,top-mt,bot+1+mb,bot+1+mb-top+mt,(top-mt+bot+1+mb)/2,lb+1+ml,face.astype(int).tolist(),lip.astype(int).tolist()))
