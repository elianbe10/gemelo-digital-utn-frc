import cv2,numpy as np,json
from common import *
g=cv2.imread(B+'planos/planimetria_campus.png',0)
x0,y0,x1,y1=1380,930,1730,1310
sub=(g[y0:y1,x0:x1]<80).astype(np.uint8)
n,lab,st,cen=cv2.connectedComponentsWithStats(sub)
pts=[]
for i in range(1,n):
    a=st[i,4]; w,h=st[i,2],st[i,3]
    if 12<=a<=60 and w<=10 and h<=10: pts.append((round(cen[i][0]+x0,1),round(cen[i][1]+y0,1)))
print(len(pts))
json.dump(pts,open('north.json','w'))
im=cv2.cvtColor(g,cv2.COLOR_GRAY2BGR)
for x,y in pts: cv2.circle(im,(int(x),int(y)),4,(0,0,255),1)
cv2.imwrite('n3.png',cv2.resize(im[y0:y1,x0:x1],None,fx=2,fy=2,interpolation=cv2.INTER_NEAREST))
