import json,math,sys
from PIL import Image,ImageDraw
from common import *
d=json.load(open(sys.argv[1])); x0,y0,x1,y1=map(int,sys.argv[2:6]); z=float(sys.argv[6])
im=Image.open(B+'planos/planimetria_campus.png').convert('RGB').crop((x0,y0,x1,y1))
im=im.resize((int((x1-x0)*z),int((y1-y0)*z)),Image.LANCZOS)
dr=ImageDraw.Draw(im)
rings=json.load(open('rings.json'))
for x,y,s in rings:
    if x0<=x<=x1 and y0<=y<=y1: dr.ellipse([( (x-x0)*z-3,(y-y0)*z-3),((x-x0)*z+3,(y-y0)*z+3)],outline=(0,170,0))
for p in d['plazas']:
    c,s=math.cos(p['rot']),math.sin(p['rot'])
    pts=[]
    for lx,lz in [(-1,-1),(1,-1),(1,1),(-1,1)]:
        lx*=p['largo']/2; lz*=p['ancho']/2
        u,v=w2p(p['x']+lx*c+lz*s, p['z']-lx*s+lz*c); pts.append(((u-x0)*z,(v-y0)*z))
    if all(-50<a<im.width+50 and -50<b<im.height+50 for a,b in pts):
        dr.polygon(pts,outline=(220,0,0))
        u,v=w2p(p['x']-c*p['largo']/2, p['z']+s*p['largo']/2)  # -x end (nose)
        dr.ellipse([((u-x0)*z-2,(v-y0)*z-2),((u-x0)*z+2,(v-y0)*z+2)],fill=(0,0,255))
im.save(sys.argv[7])
