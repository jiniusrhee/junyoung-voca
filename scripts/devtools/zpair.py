# zpair.py <real> <ours> x0 y0 x1 y1 [scale] [dy] : 같은 자리를 키워 위(실제) · 아래(우리) + 차이 → phone/z_<ours>.png
import sys
import numpy as np
from PIL import Image
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from inkbox import S  # 캡처 폴더(phone/)
a=Image.open(S+sys.argv[1]+'.png').convert('RGB'); b=Image.open(S+sys.argv[2]+'.png').convert('RGB')
x0,y0,x1,y1=[int(v) for v in sys.argv[3:7]]; sc=float(sys.argv[7]) if len(sys.argv)>7 else 3
dy=int(sys.argv[8]) if len(sys.argv)>8 else 0
A=a.crop((x0,y0,x1,y1)); B=b.crop((x0,y0+dy,x1,y1+dy))
d=np.abs(np.asarray(A).astype(int)-np.asarray(B).astype(int)).max(-1)
D=Image.fromarray(np.clip(d*6,0,255).astype(np.uint8)).convert('RGB')
w=int((x1-x0)*sc); h=int((y1-y0)*sc)
out=Image.new('RGB',(w*3+12,h),(255,0,255))
for i,im in enumerate((A,B,D)): out.paste(im.resize((w,h),Image.LANCZOS if i<2 else Image.NEAREST),(i*(w+6),0))
out.save(S+'z_'+sys.argv[2]+'.png'); print(out.size,'diff mean %.2f max %d  >12: %d'%(d.mean(),d.max(),(d>12).sum()))
