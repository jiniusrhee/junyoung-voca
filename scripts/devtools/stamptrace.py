# stamptrace.py <그림> <x,y,w,h> <out.txt> : 여러 바탕 위에 걸친 한 색 그림(체크 도장)의 윤곽 — 픽셀마다 '바탕 후보 ↔ 그림 색' 직선에 가장 잘 놓이는 후보로 덮임을 구해 4배로 키워 0.5 에서 끊는다
import sys, numpy as np, cv2
from PIL import Image
src=sys.argv[1]; x0,y0,w,h=[int(v) for v in sys.argv[2].split(',')]
A=np.asarray(Image.open(src).convert('RGB')).astype(float)[y0:y0+h,x0:x0+w]
fg=np.array([90,198,62.])
bgs=[np.array(c,float) for c in [(187,226,221),(136,163,120),(36,37,38),(236,241,232),(178,198,166)]]
best=np.full(A.shape[:2],1e9); alpha=np.zeros(A.shape[:2])
for bg in bgs:
    v=fg-bg; t=((A-bg)@v)/(v@v); tc=np.clip(t,0,1); res=np.linalg.norm(A-(bg+tc[...,None]*v),axis=2)
    m=res<best; best[m]=res[m]; alpha[m]=tc[m]
K=4
big=cv2.resize(alpha.astype(np.float32),(w*K,h*K),interpolation=cv2.INTER_CUBIC)
mask=(big>=0.5).astype(np.uint8)
cs,_=cv2.findContours(mask,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
c=max(cs,key=cv2.contourArea)[:,0,:].astype(float)
pts=(c+0.5)/K-0.5
# 부드럽게(5점 이동 평균) 하고 0.25px 마다 한 점
k=9; pad=np.concatenate([pts[-k:],pts,pts[:k]]); sm=np.stack([np.convolve(pad[:,i],np.ones(k)/k,mode='same') for i in (0,1)],1)[k:-k]
sm=sm[::2]
print('area',cv2.contourArea(c.astype(np.float32))/K/K,'bbox x',x0+sm[:,0].min(),x0+sm[:,0].max(),'y',y0+sm[:,1].min(),y0+sm[:,1].max())
open(sys.argv[3],'w').write('M'+' L'.join(f'{x0+p[0]:.2f} {y0+p[1]:.2f}' for p in sm)+'Z')
# 꺾이는 곳(모서리) 찾기: 앞뒤 6점의 방향이 35도 넘게 바뀌는 곳의 봉우리
n=len(sm); d=6
a=np.arctan2(*(np.roll(sm,-d,0)-sm).T[::-1]); b=np.arctan2(*(sm-np.roll(sm,d,0)).T[::-1])
turn=np.abs((a-b+np.pi)%(2*np.pi)-np.pi)*180/np.pi
idx=[i for i in range(n) if turn[i]>35 and turn[i]==turn[max(0,i-10):i+11].max()]
print('corners',' '.join(f'{x0+sm[i,0]:.1f},{y0+sm[i,1]:.1f}({turn[i]:.0f})' for i in idx))
Image.fromarray((np.clip(big,0,1)*255).astype('uint8')).save(sys.argv[3][:-4]+'_a.png')
