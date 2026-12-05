import cv2,numpy as np,json
from common import *
g=cv2.imread(B+'planos/planimetria_campus.png',0)
real=g[1999-6:1999+7,907-6:907+7]
R=cv2.matchTemplate(g,real,cv2.TM_CCOEFF_NORMED)
th=0.42
ys,xs=np.where(R>th)
order=np.argsort(-R[ys,xs])
pts=[]
taken=np.zeros(R.shape,bool)
for i in order:
    y,x=ys[i],xs[i]
    if taken[max(0,y-6):y+7,max(0,x-6):x+7].any(): continue
    taken[y,x]=True; pts.append((int(x)+6,int(y)+6,round(float(R[y,x]),2)))
print(len(pts)); json.dump(pts,open('rings.json','w'))
