import json,math
import os
# raiz de modelado_facultad (este archivo vive en scripts/calce_plazas/)
B=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')+os.sep
U0,V0,X0,Z0,S=882,1179,-13.79,-8.66,21.125
EXU,EXV,EZU,EZV=-0.5710,0.8209,-0.8209,-0.5710
K=3.03347
def w2p(x,z):
    X,Z=x-X0,z-Z0
    u=U0+S*(EXU*X+EZU*Z); v=V0+S*(EXV*X+EZV*Z)
    return 875+(u-198)/K, 1536+(v-1576)/K
def p2w(px,py):
    u=198+(px-875)*K; v=1576+(py-1536)*K
    du,dv=u-U0,v-V0
    return X0+(du*EXU+dv*EXV)/S, Z0+(du*EZU+dv*EZV)/S
PXM=S/K
def load(path=B+'modulos/estacionamiento/datos/datos_estacionamiento.json'):
    return json.load(open(path))
def rows(d):
    r={}
    for p in d['plazas']: r.setdefault(p['id'].rsplit('-',1)[0],[]).append(p)
    return r
def axes(rot):
    # world dir of local x (largo) and local z (ancho)
    c,s=math.cos(rot),math.sin(rot)
    return (c,-s),(s,c)
def wdir2p(dx,dz):
    a=w2p(dx,dz); b=w2p(0,0); return a[0]-b[0],a[1]-b[1]
