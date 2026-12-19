"""prof.py <실제> <우리> x0 y0 x1 y1 [fg r,g,b] : 한 색 그림의 행 · 열 덮임 합을 두 캡처에서 나란히 (바탕 = 영역 왼쪽 위 px)"""
import os, sys, numpy as np
from PIL import Image
S=os.environ['SP']+'/phone/'
a,b=sys.argv[1],sys.argv[2]; x0,y0,x1,y1=[int(v) for v in sys.argv[3:7]]
fg=np.array([float(v) for v in sys.argv[7].split(',')]) if len(sys.argv)>7 else np.array([250,249,254.])
def cov(n):
    im=np.asarray(Image.open(S+n+'.png').convert('RGB')).astype(float)[y0:y1,x0:x1]
    bg=im[0,0]
    return np.clip(((im-bg)@(fg-bg))/((fg-bg)@(fg-bg)),0,1)
A,B=cov(a),cov(b)
ys,xs=np.mgrid[0:A.shape[0],0:A.shape[1]]
for nm,w in ((a,A),(b,B)):
    print(nm,'area %.1f  c %.2f %.2f'%(w.sum(),(w*xs).sum()/w.sum()+x0,(w*ys).sum()/w.sum()+y0))
print('rows (y: 실제 | 우리 | 차)')
ra,rb=A.sum(1),B.sum(1)
print(' '.join('%d:%.1f|%.1f|%+.1f'%(y0+i,ra[i],rb[i],rb[i]-ra[i]) for i in range(len(ra)) if abs(rb[i]-ra[i])>0.45))
print('cols')
ca,cb=A.sum(0),B.sum(0)
print(' '.join('%d:%.1f|%.1f|%+.1f'%(x0+i,ca[i],cb[i],cb[i]-ca[i]) for i in range(len(ca)) if abs(cb[i]-ca[i])>0.45))
print('rms %.4f'%np.sqrt(((A-B)**2).mean()))
