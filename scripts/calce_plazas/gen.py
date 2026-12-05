import json,math,copy
import numpy as np
from common import *
rings=json.load(open('rings.json'))
import cv2
_g=cv2.imread(B+'planos/planimetria_campus.png',0)
RS=cv2.matchTemplate(_g,_g[1999-6:1999+7,907-6:907+7],cv2.TM_CCOEFF_NORMED)
TH=0.30
def ringok(px,py):
    # localizar el centro exacto (mejor score en ±4)
    w=RS[py-6-4:py-6+5, px-6-4:px-6+5]
    iy,ix=np.unravel_index(np.argmax(w),w.shape); cx,cy=px-4+ix,py-4+iy
    ang=np.linspace(0,2*np.pi,12,endpoint=False)
    wh=sum(_g[int(round(cy+6*np.sin(t))),int(round(cx+6*np.cos(t)))]>180 for t in ang)
    dk=max(sum(_g[int(round(cy+dy+2*np.sin(t))),int(round(cx+dx+2*np.cos(t)))]<130 for t in ang) for dx in (-1,0,1) for dy in (-1,0,1))
    return wh>=6 and dk>=7 and w.max()>=TH
BLACK=[(1385,2045,1600,2080)]
north=json.load(open('north.json'))
d=load()
old=rows(d)
sub_of={k:v[0]['subzona'] for k,v in old.items()}
sec_of={k:v[0]['sector'] for k,v in old.items()}
R2=1/math.sqrt(2)
out=[]
log=[]
def emit(prefix,sector,subzona,centers,axis,ancho_px,largo_px,tipo='auto'):
    ax=np.array(axis,float); ax/=np.linalg.norm(ax)
    for i,(cx,cy) in enumerate(centers):
        wx,wz=p2w(cx,cy); wx2,wz2=p2w(cx+ax[0],cy+ax[1])
        dx,dz=wx2-wx,wz2-wz
        rot=math.atan2(-dz,dx)
        out.append({'id':f'{prefix}-{i+1:02d}','sector':sector,'subzona':subzona,
            'x':round(wx,2),'z':round(wz,2),'rot':round(rot,4),
            'ancho':round(ancho_px/PXM,2),'largo':round(largo_px/PXM,2),'tipo_vehiculo':tipo})
    log.append((prefix,len(centers)))
def pick(vert,coord,lo,hi,extra=(),tol=4):
    near=[(x if vert else y) for x,y,_ in rings if abs((x if vert else y)-coord)<=7 and lo<=(y if vert else x)<=hi]
    if len(near)>=3: coord=float(np.median(near))
    cs=[coord]+list(extra)
    sel=[]
    for c in cs:
        c=int(round(c))
        for b in range(int(lo),int(hi)+1):
            if vert: w=RS[b-6-2:b-6+3, c-6-4:c-6+5]
            else: w=RS[c-6-4:c-6+5, b-6-2:b-6+3]
            sc=float(w.max())
            if sc<TH: continue
            px,py=(c,b) if vert else (b,c)
            if any(x0<=px<=x1 and y0<=py<=y1 for x0,y0,x1,y1 in BLACK): continue
            if not ringok(px,py): continue
            sel.append((b,c,sc))
    sel.sort()
    # keep local maxima
    best={}
    for b,a,sc in sel:
        if all(not(abs(b-b2)<9 and sc2>sc) for b2,a2,sc2 in sel): best[b]=(b,a,sc)
    sel=sorted(best.values())
    sel.sort()
    res=[]
    for b,a,s in sel:
        if res and b-res[-1][0]<9:
            if s>res[-1][2]: res[-1]=(b,a,s)
            continue
        res.append((b,a,s))
    return [r[0] for r in res]
def pitch(al):
    if len(al)<2: return 16.5
    df=np.diff(al); df=df[(df>12)&(df<22)]
    return float(np.median(df)) if len(df) else 16.5
def row(prefix,vert,coord,lo,hi,depth,nose=None,angled=None,extra=(),sector=None,subzona=None,tipo='auto'):
    al=pick(vert,coord,lo,hi,extra)
    p=pitch(al)
    a,b=depth; mid=(a+b)/2
    centers=[(mid,t) if vert else (t,mid) for t in al]
    if angled is None:
        # perpendicular stall; axis along depth, +x pointing away from nose side
        sgn = 1 if nose=='a' else -1   # nose at 'a' (lower coord) -> +x toward b
        axis=(sgn,0) if vert else (0,sgn)
        ancho=min(max(p,15.3),18.5); largo=min(abs(b-a)-2,32.5)
    else:
        nx,ny=angled; axis=(-nx,-ny)
        ancho=p*R2; largo=26.0
    emit(prefix,sector or sec_of.get(prefix),subzona or sub_of.get(prefix),centers,axis,ancho,largo,tipo)
    return al
# ---------------- CRUZ ROJA FRONTAL ----------------
row('CRF-AO1',True,907,1930,2156,(896,931),'a',extra=(919,))
row('CRF-AO2',True,985,1930,2158,(962,997),'b')
row('CRF-AUD',False,2122,1005,1228,(2115,2150),'a')
row('CRF-AL1',True,1247,1930,2158,(1236,1271),'a')
row('CRF-AL2',True,1338,1930,2158,(1310,1345),'b')
row('CRF-AL3',True,1361,1958,2158,(1353,1378),angled=(-R2,-R2))
row('CRF-AL4',True,1430,1958,2158,(1410,1440),angled=(R2,-R2))
row('CRF-AL5',True,1450,1958,2158,(1440,1466),angled=(-R2,-R2))
row('CRF-AL6',True,1519,1975,2158,(1504,1532),angled=(R2,-R2))
row('CRF-AL8',True,1542,1975,2158,(1532,1560),angled=(-R2,-R2),sector='cruz_roja_frontal',subzona='Entre Auditorio y Laboratorios')
row('CRF-AL7',True,1608,1965,2158,(1591,1617),angled=(R2,-R2))
k=1
row(f'CRF-P{k:02d}',True,816,2212,2370,(810,838),angled=(-R2,R2),sector='cruz_roja_frontal',subzona='Playón Cruz Roja Borde Cubierto'); k+=1
for isl,(xl,xr) in enumerate([(887,914),(977,1005),(1070,1097),(1158,1186),(1249,1277),(1337,1365),(1431,1458),(1522,1549)],1):
    c=(xl+xr)/2
    row(f'CRF-P{k:02d}',True,xl,2212,2370,(c-26,c-1),angled=(R2,R2),sector='cruz_roja_frontal',subzona=f'Playón Cruz Roja Isla {isl}'); k+=1
    row(f'CRF-P{k:02d}',True,xr,2212,2370,(c+1,c+28),angled=(-R2,R2),sector='cruz_roja_frontal',subzona=f'Playón Cruz Roja Isla {isl}'); k+=1
row(f'CRF-P{k:02d}',True,1610,2212,2370,(1594,1620),angled=(R2,R2),sector='cruz_roja_frontal',subzona='Playón Cruz Roja Borde Este')
# ---------------- CUBIERTO ----------------
for j,(a,b) in enumerate([(2232,2264),(2264,2296)]):
    cs=[(537+15.5*(i+0.5),(a+b)/2) for i in range(6)]
    emit(f'CRC-A{j+1}','cruz_roja_cubierto','Estacionamiento Cubierto de Autos',cs,(0,1 if j==0 else -1),15.0,30.0)
for k2 in ('CRC-M1','CRC-M2'):
    for p in old[k2]: out.append(copy.deepcopy(p))
    log.append((k2,len(old[k2])))
# ---------------- ESTE ----------------
row('EST-LABN',True,1688,1600,1950,(1675,1709),'a')
row('EST-LABS',True,1688,1950,2160,(1675,1709),'a')
row('EST-45N',True,1749,1690,1880,(1739,1764),angled=(-R2,-R2))
row('EST-45S',True,1749,1960,2150,(1739,1764),angled=(-R2,-R2))
row('EST-SORW',True,1816,1630,1950,(1792,1823),'b')
row('EST-COMW',True,1816,1950,2170,(1792,1823),'b')
row('EST-ACC',True,1818,2195,2275,(1795,1824),'b')
row('EST-SORE',True,2008,1665,1910,(1998,2031),'a')
row('EST-SUN1',False,1462,1925,2125,(1448,1482),'a')
row('EST-SUN2',False,1495,1925,2125,(1482,1516),'a')
row('EST-SUS',False,1557,1925,2110,(1545,1579),'a')
row('EST-VC1',True,2080,1550,1875,(2072,2105),'a')
row('EST-VC2',True,2114,1550,1875,(2105,2139),'b')
row('EST-VNE11',True,2194,1450,1660,(2185,2219),'a')
row('EST-VNE12',True,2228,1450,1660,(2219,2253),'b')
row('EST-VNE21',True,2194,1690,1880,(2185,2219),'a')
row('EST-VNE22',True,2228,1690,1880,(2219,2253),'b')
row('EST-HSE11',False,1935,2100,2290,(1919,1954),'a')
row('EST-HSE12',False,1970,2100,2290,(1954,1988),'b')
row('EST-HSE21',False,2034,2070,2290,(2018,2052),'a')
row('EST-HSE22',False,2068,2070,2290,(2052,2087),'b')
row('EST-COMS',False,2140,1820,2030,(2124,2166),'a')
row('EST-HSE31',False,2130,2038,2290,(2116,2151),'a')
row('EST-HSE32',False,2167,2038,2290,(2151,2185),'b')
row('EST-HSE41',False,2245,1870,2265,(2229,2263),'a')
row('EST-HSE42',False,2279,1870,2265,(2263,2297),'b')
row('EST-CRSUR',False,2360,1815,2290,(2343,2377),'b')
# ---------------- NORTE ----------------
def nrow(prefix,A,B,depth_px=30.0,flip=False):
    A=np.array(A,float);B=np.array(B,float);u=(B-A)/np.linalg.norm(B-A)
    nrm=np.array([-u[1],u[0]])
    sel=[]
    for x,y in north:
        P=np.array([x,y])-A; t=P@u; s=P@nrm
        if abs(s)<=6 and -10<=t<=np.linalg.norm(B-A)+10: sel.append((t,x,y))
    sel.sort()
    ts=[s[0] for s in sel]
    p=pitch(ts) if len(ts)>1 else 18
    emit(prefix,'norte_gallardo_malvinas',sub_of[prefix],[(s[1],s[2]) for s in sel],tuple(-nrm if flip else nrm),p,depth_px)
nrow('NOR-EXT',(1506,956),(1701.5,1093))
nrow('NOR-CEN2',(1460,1022.5),(1700,1190),flip=True)
nrow('NOR-CEN1',(1442.5,1047.5),(1681.5,1216))
nrow('NOR-MAL1',(1429,1137.5),(1458.5,1158.5))
nrow('NOR-MAL2',(1509,1193.5),(1680,1314))
# Gallardo: estacionamientos dibujados sin topes
def grow(prefix,start,dirv,n,pitch_px,depthv,depth_px,sub):
    s=np.array(start,float);u=np.array(dirv,float);u/=np.linalg.norm(u)
    dv=np.array(depthv,float);dv/=np.linalg.norm(dv)
    cs=[tuple(s+u*pitch_px*(i+0.5)+dv*depth_px/2) for i in range(n)]
    emit(prefix,'norte_gallardo_malvinas',sub,cs,tuple(dv),pitch_px*0.95,depth_px-3)
grow('NOR-GAL',(1441.4,938.6),(-0.614,0.789),8,17.4,(0.789,0.614),32,'Frente SE Edificio Gallardo')
grow('NOR-GAL2',(1447,935),(0.623,-0.782),4,17.7,(0.789,0.614),34,'Frente SE Edificio Gallardo Norte')
d2=copy.deepcopy(d); d2['plazas']=out
import collections
cnt=collections.Counter(p['sector'] for p in out)
print(dict(cnt), len(out))
# La capacidad pasa a ser la que dibuja el plano (decisión 04/12: 680, no 730)
d2['meta']['capacidad_total_autos']=len(out)
d2['meta']['referencia_plano']='PLANIMETRIA TERRENO UTN (%d Plazas · 2 Garitas · 4 Carriles Reversibles · 8 Cámaras ALPR)'%len(out)
for s in d2['sectores']: s['capacidad_nominal']=cnt.get(s['id'],0)
for k,n in log: print(k,n, '(antes %d)'%len(old[k]) if k in old else '(nueva)')
json.dump(d2,open('nuevo.json','w'),ensure_ascii=False,indent=2)
