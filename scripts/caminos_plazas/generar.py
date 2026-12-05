# -*- coding: utf-8 -*-
"""
Caminos de estacionamiento: para cada plaza de autos calcula
  - el recorrido de ENTRADA desde el final de la ruta de su playa (pasillos + maniobra de frente a la plaza), y
  - el recorrido de SALIDA (marcha atrás para salir de la plaza + pasillos hasta el inicio de la ruta de egreso).

Grilla de 0,5 m sobre el campus: se puede circular por las calzadas de core/js/entorno.js, no por edificios,
veredas, canteros, islas ni plazas. Los caminos van por el centro de los pasillos y después se corren a la derecha
(circulación por mano derecha) lo que permita el ancho. Salida: modulos/estacionamiento/datos/caminos_plazas.json

Uso:  python scripts/caminos_plazas/generar.py
Requiere numpy y opencv-python.
"""
import json, math, re, os, sys, heapq, time
import numpy as np
import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
B = os.path.normpath(os.path.join(HERE, '..', '..'))
SRC = open(os.path.join(B, 'core', 'js', 'entorno.js'), encoding='utf-8').read()
DATA = json.load(open(os.path.join(B, 'modulos', 'estacionamiento', 'datos', 'datos_estacionamiento.json'), encoding='utf-8'))
OUT = os.path.join(B, 'modulos', 'estacionamiento', 'datos', 'caminos_plazas.json')

# --- conversión plano UV <-> mundo (idéntica a uvAMundo de entorno.js) ---
U0, V0, X0, Z0, PX = 882, 1179, -13.79, -8.66, 21.125
EXU, EXV, EZU, EZV = -0.5710, 0.8209, -0.8209, -0.5710
def uvw(u, v):
    du, dv = u - U0, v - V0
    return X0 + (du * EXU + dv * EXV) / PX, Z0 + (du * EZU + dv * EZV) / PX
def dir_der(dx, dz):
    """Vector unitario a la DERECHA de un sentido de marcha (dx, dz) en el mundo (mano derecha del plano)."""
    du, dv = PX * (EXU * dx + EZU * dz), PX * (EXV * dx + EZV * dz)   # sentido en UV
    ru, rv = -dv, du                                                    # derecha en UV (u a la derecha, v hacia abajo)
    rx, rz = (ru * EXU + rv * EXV) / PX, (ru * EZU + rv * EZV) / PX
    n = math.hypot(rx, rz) or 1
    return rx / n, rz / n

# --- extracción de polígonos de entorno.js ---
NUM = r"(-?[\d.]+)"
def pts_of(t):
    return [(float(a), float(b)) for a, b in re.findall(r"\[\s*" + NUM + r"\s*,\s*" + NUM + r"\s*\]", t)]
def bloque(nombre):
    i = SRC.index('const ' + nombre + ' =')
    j = min(k for k in (SRC.find('[', i), SRC.find('{', i)) if k >= 0)
    abre = SRC[j]; cierra = ']' if abre == '[' else '}'
    prof = 0
    for k in range(j, len(SRC)):
        if SRC[k] in '[{': prof += 1
        elif SRC[k] in ']}':
            prof -= 1
            if prof == 0:
                txt = SRC[j:k + 1]
                txt = re.sub(r'//[^\n]*', '', txt)
                txt = re.sub(r'(\b[a-zA-Z_]\w*)\s*:', r'"\1":', txt)
                txt = re.sub(r',\s*([\]}])', r'\1', txt)
                return json.loads(txt)
    raise ValueError(nombre)

calles = [pts_of(m.group(1)) for m in re.finditer(r"agregarSuperficieUV\(\s*(\[\s*\[[^()]*?\]\s*\])\s*,\s*mats\.calle", SRC, re.S)]
cz = bloque('calzadaGaritaUV')
edificios = [pts_of(m.group(1)) for m in re.finditer(r"polyUV:\s*(\[.*?\])\s*,\s*alto", SRC, re.S)]
veredas = [v['p'] for v in bloque('veredasPlanoUV')]
canteros = bloque('canterosUV')
veredas_int = bloque('veredasInternasUV')

# --- grilla ---
RES = 0.5
GX0, GX1, GZ0, GZ1 = -140.0, 235.0, -250.0, 75.0
W = int((GX1 - GX0) / RES); H = int((GZ1 - GZ0) / RES)
def celda(x, z): return int(round((z - GZ0) / RES)), int(round((x - GX0) / RES))
def mundo(r, c): return GX0 + c * RES, GZ0 + r * RES
def mascara(polys):
    m = np.zeros((H, W), np.uint8)
    for poly in polys:
        P = np.array([[(x - GX0) / RES, (z - GZ0) / RES] for x, z in (uvw(u, v) for u, v in poly)], np.int32)
        cv2.fillPoly(m, [P], 1)
    return m.astype(bool)

GZ, GXm = np.mgrid[0:H, 0:W]
GXw = GX0 + GXm * RES; GZw = GZ0 + GZ * RES

PLAZAS = DATA['plazas']
def rect_mask(p, extra=0.0):
    c, s = math.cos(p['rot']), math.sin(p['rot'])
    L, Wd = p['largo'] / 2 + extra, p['ancho'] / 2 + extra
    x0, x1 = p['x'] - 4, p['x'] + 4; z0, z1 = p['z'] - 4, p['z'] + 4
    r0, c0 = celda(x0, z0); r1, c1 = celda(x1, z1)
    r0, r1 = max(0, min(r0, r1)), min(H, max(r0, r1) + 1); c0, c1 = max(0, min(c0, c1)), min(W, max(c0, c1) + 1)
    dx = GXw[r0:r1, c0:c1] - p['x']; dz = GZw[r0:r1, c0:c1] - p['z']
    a = dx * c - dz * s; b = dx * s + dz * c          # local (largo, ancho): ver aMundo() de estacionamiento.js
    return (r0, r1, c0, c1), (np.abs(a) <= L) & (np.abs(b) <= Wd)

permitido = mascara(calles) | mascara([cz['p']])
obst = mascara(edificios) | mascara(veredas) | mascara(canteros) | mascara(veredas_int) | mascara(cz['h'])
plazas_m = np.zeros((H, W), bool)
for p in PLAZAS:
    (r0, r1, c0, c1), m = rect_mask(p)
    plazas_m[r0:r1, c0:c1] |= m
libre = permitido & ~obst & ~plazas_m
DIST = cv2.distanceTransform(libre.astype(np.uint8), cv2.DIST_L2, 5) * RES   # m al borde/obstáculo más cercano
CLEAR = 1.0                                                                  # semiancho del auto + margen
OK = DIST >= CLEAR

def dist_en(x, z):
    r, c = celda(x, z)
    return float(DIST[r, c]) if 0 <= r < H and 0 <= c < W else 0.0

# --- anclas: fin de la ruta de llegada / inicio de la ruta de egreso (uv, igual que trafico_gta.js) ---
ANCLAS_IN = {   # id de arista: (punto previo, punto final)
    'ml_frontal_tail':        ((400, 3575), (911, 3575)),
    'cr_inside_to_frontal':   ((2680, 3502), (1836, 3502)),
    'cr_inside_to_este':      ((3155, 3614), (3277, 3629)),
    'cr_inside_to_este_alta': ((3115, 2886), (3542, 2886)),
    'cr_inside_to_norte':     ((2719, 788), (2701, 765)),
    'ml_a_cubierto':          ((-793, 3546), (-784, 3566)),
}
ANCLAS_OUT = {  # id de arista: (punto inicial, punto siguiente)
    'ml1_out_approach':       ((1250, 3560), (450, 3560)),
    'ml2_out_approach':       ((1250, 3512), (450, 3512)),
    'cr1_out_from_frontal':   ((1450, 3605), (2350, 3605)),
    'cr1_out_from_este':      ((3300, 3530), (3150, 3520)),
    'cr1_out_from_este_alta': ((3487, 2842), (3105, 2840)),
    'cr1_out_from_norte':     ((2669, 799), (2682, 818)),
    'cubierto_a_ml':          ((-574, 3470), (-574, 3342)),
}
SECTOR_ANCLAS = {
    'cruz_roja_frontal':       (['ml_frontal_tail', 'cr_inside_to_frontal'], ['ml1_out_approach', 'ml2_out_approach', 'cr1_out_from_frontal'], False),
    'este_soro_sueldo':        (['cr_inside_to_este', 'cr_inside_to_este_alta'], ['cr1_out_from_este', 'cr1_out_from_este_alta'], True),
    'norte_gallardo_malvinas': (['cr_inside_to_norte'], ['cr1_out_from_norte'], False),
    'cruz_roja_cubierto':      (['ml_a_cubierto'], ['cubierto_a_ml'], False),
}

NB = [(1, 0, 1.0), (-1, 0, 1.0), (0, 1, 1.0), (0, -1, 1.0), (1, 1, 1.4142), (1, -1, 1.4142), (-1, 1, 1.4142), (-1, -1, 1.4142)]
COSTO = 1.0 + 2.0 / np.maximum(DIST, 0.5)    # preferir el centro de los pasillos

def dijkstra(ax, az, hx, hz, bloquear_atras):
    """Costo y predecesor desde el ancla. Se bloquea un semidisco de 5 m para que el auto no dé media vuelta
    en el ancla (bloquear_atras=True: detrás del sentido de llegada; False: delante del sentido de salida)."""
    ok = OK.copy()
    dx = GXw - ax; dz = GZw - az
    proy = dx * hx + dz * hz
    lat = np.abs(-dx * hz + dz * hx)
    cerca = dx * dx + dz * dz < 81
    # El auto sigue derecho ~3 m antes de poder doblar y nunca vuelve hacia atrás cerca del ancla (sin media vuelta)
    if bloquear_atras:
        ok &= ~(cerca & ((proy < -0.5) | ((proy < 3.0) & (lat > 1.3))))
    else:
        ok &= ~(cerca & ((proy > 0.5) | ((proy > -3.0) & (lat > 1.3))))
    s = celda(ax, az)
    r0, c0 = s
    ok[max(0, r0 - 2):r0 + 3, max(0, c0 - 2):c0 + 3] = True
    D = np.full((H, W), np.inf); P = np.full((H, W), -1, np.int64)
    D[s] = 0; pq = [(0.0, r0, c0)]
    okl = ok; cost = COSTO
    while pq:
        d, r, c = heapq.heappop(pq)
        if d > D[r, c]: continue
        for dr, dc, l in NB:
            rr, cc = r + dr, c + dc
            if rr < 0 or cc < 0 or rr >= H or cc >= W or not okl[rr, cc]: continue
            nd = d + l * cost[rr, cc]
            if nd < D[rr, cc]:
                D[rr, cc] = nd; P[rr, cc] = r * W + c; heapq.heappush(pq, (nd, rr, cc))
    return D, P

def camino(D, P, x, z):
    r, c = celda(x, z)
    if not (0 <= r < H and 0 <= c < W) or not np.isfinite(D[r, c]): return None
    out = []
    k = r * W + c
    while k >= 0:
        rr, cc = divmod(int(k), W); out.append(mundo(rr, cc)); k = P[rr, cc]
    return out[::-1]   # desde el ancla

def suavizar(pts, it=4):
    a = np.array(pts, float)
    for _ in range(it):
        if len(a) < 5: break
        b = a.copy(); b[1:-1] = (a[:-2] + a[1:-1] * 2 + a[2:]) / 4; a = b
    return a

def rdp(pts, eps):
    pts = [tuple(p) for p in pts]
    if len(pts) < 3: return pts
    a, b = np.array(pts[0]), np.array(pts[-1]); ab = b - a; n = np.linalg.norm(ab)
    dd = [abs(ab[0] * (p[1] - a[1]) - ab[1] * (p[0] - a[0])) / n if n else np.linalg.norm(np.array(p) - a) for p in pts]
    i = int(np.argmax(dd))
    if dd[i] > eps: return rdp(pts[:i + 1], eps)[:-1] + rdp(pts[i:], eps)
    return [pts[0], pts[-1]]

def remuestrear(pts, paso=0.5):
    a = np.array(pts, float); seg = np.hypot(*np.diff(a, axis=0).T); L = np.r_[0, np.cumsum(seg)]
    if L[-1] < 1e-6: return a
    s = np.linspace(0, L[-1], max(2, int(L[-1] / paso) + 1))
    return np.c_[np.interp(s, L, a[:, 0]), np.interp(s, L, a[:, 1])]

def a_la_derecha(pts, taper_ini=2.5, taper_fin=4.0, maxoff=1.25):
    """Corre el camino a la derecha (mano derecha) lo que permita el pasillo, con transición en los extremos."""
    a = remuestrear(pts, 0.5)
    if len(a) < 3: return a
    seg = np.hypot(*np.diff(a, axis=0).T); L = np.r_[0, np.cumsum(seg)]; tot = L[-1]
    t = np.gradient(a, axis=0); t /= np.maximum(np.hypot(t[:, 0], t[:, 1]), 1e-9)[:, None]
    R = np.array([dir_der(*v) for v in t])
    off = np.array([min(maxoff, max(0.0, dist_en(*p) - CLEAR - 0.05)) for p in a])
    k = 6
    off = np.array([off[max(0, i - k):i + k + 1].min() for i in range(len(off))])      # mínimo móvil
    fac = np.clip(L / taper_ini, 0, 1) * np.clip((tot - L) / taper_fin, 0, 1)
    off = off * fac
    off = np.convolve(np.r_[[off[0]] * 4, off, [off[-1]] * 4], np.ones(9) / 9, 'valid')
    b = a + R * off[:, None]
    for i in range(len(b)):                           # nunca más cerca del borde que CLEAR
        if dist_en(*b[i]) < CLEAR - 0.05 and dist_en(*a[i]) >= dist_en(*b[i]): b[i] = a[i]
    return b

def bezier(p0, p1, p2, p3, n=14):
    p0, p1, p2, p3 = map(np.array, (p0, p1, p2, p3))
    t = np.linspace(0, 1, n)[:, None]
    return ((1 - t) ** 3) * p0 + 3 * ((1 - t) ** 2) * t * p1 + 3 * (1 - t) * t * t * p2 + (t ** 3) * p3

def dir_pasillo(ox, oz):
    """Dirección del pasillo en O: eje principal de las celdas libres en 5 m a la redonda."""
    r, c = celda(ox, oz); k = int(5 / RES)
    sub = OK[max(0, r - k):r + k + 1, max(0, c - k):c + k + 1]
    ys, xs = np.nonzero(sub)
    if len(xs) < 6: return None
    v = np.c_[xs - xs.mean(), ys - ys.mean()].astype(float)
    w, V = np.linalg.eigh(v.T @ v)
    e = V[:, 1]
    return e[0] / np.hypot(*e), e[1] / np.hypot(*e)

def libre_pt(x, z, m=CLEAR): return dist_en(x, z) >= m

def sin_horquilla(cam):
    """Rechaza caminos con media vuelta (giro > ~120 grados en menos de 6 m)."""
    if cam is None or len(cam) < 4: return True
    a = remuestrear(rdp(suavizar(cam), 0.08), 1.0)
    for k in (3, 5):
        for i in range(k, len(a) - k):
            u = a[i] - a[i - k]; w = a[i + k] - a[i]
            nu, nw = np.linalg.norm(u), np.linalg.norm(w)
            if nu > 1e-6 and nw > 1e-6 and float(np.dot(u, w)) < -0.35 * nu * nw: return False
    return True

def sigue_sentido(cam, ref, d, desde_fin):
    """El camino (lista de celdas) debe continuar en el sentido d a 2,5 y 5 m del punto ref (sin media vuelta)."""
    a = np.array(cam[::-1] if desde_fin else cam, float)
    if len(a) < 2: return True
    dd = np.hypot(*(a - np.array(ref)).T)
    for lim in (2.5, 5.0):
        idx = np.nonzero(dd >= lim)[0]
        if len(idx) == 0: continue
        v = a[idx[0]] - np.array(ref)
        if desde_fin: v = -v
        if float(np.dot(v, d)) < -0.2 * np.linalg.norm(v): return False
    return True

# --- Dijkstra por ancla ---
t0 = time.time()
DJ_IN, DJ_OUT = {}, {}
PRE_IN, POST_OUT = {}, {}   # punto 3 m antes de cada ancla de llegada / 3 m después de cada ancla de egreso
for k, ((pu, pv), (eu, ev)) in ANCLAS_IN.items():
    ax, az = uvw(eu, ev); px_, pz_ = uvw(pu, pv); h = np.array([ax - px_, az - pz_]); h /= np.linalg.norm(h)
    DJ_IN[k] = dijkstra(ax, az, h[0], h[1], True) + ((ax, az),)
    PRE_IN[k] = (ax - h[0] * 3.0, az - h[1] * 3.0)
for k, ((su, sv), (nu, nv)) in ANCLAS_OUT.items():
    ax, az = uvw(su, sv); nx_, nz_ = uvw(nu, nv); h = np.array([nx_ - ax, nz_ - az]); h /= np.linalg.norm(h)
    DJ_OUT[k] = dijkstra(ax, az, h[0], h[1], False) + ((ax, az),)
    POST_OUT[k] = (ax + h[0] * 3.0, az + h[1] * 3.0)
print('dijkstra', round(time.time() - t0, 1), 's')

def r2(L): return [[round(float(x), 2), round(float(z), 2)] for x, z in L]

def en_otra_plaza(x, z, propia):
    for q in CERCA[propia]:
        c, s = math.cos(q['rot']), math.sin(q['rot'])
        dx, dz = x - q['x'], z - q['z']
        if abs(dx * c - dz * s) < q['largo'] / 2 - 0.25 and abs(dx * s + dz * c) < q['ancho'] / 2 - 0.25: return True
    return False

CERCA = {}
for i, p in enumerate(PLAZAS):
    CERCA[i] = [q for j, q in enumerate(PLAZAS) if j != i and abs(q['x'] - p['x']) < 9 and abs(q['z'] - p['z']) < 9]

salida = {'meta': {'generado': time.strftime('%Y-%m-%d %H:%M'), 'res_m': RES, 'despeje_m': CLEAR,
                   'anclas_in': list(ANCLAS_IN), 'anclas_out': list(ANCLAS_OUT)}, 'plazas': {}}
fallas = []
for i, p in enumerate(PLAZAS):
    if p['tipo_vehiculo'] != 'auto': continue
    ins, outs, elegir_mejor = SECTOR_ANCLAS[p['sector']]
    c_, s_ = math.cos(p['rot']), math.sin(p['rot'])
    lx = np.array([c_, -s_]); C = np.array([p['x'], p['z']]); Lm = p['largo'] / 2
    # lado abierto de la plaza (hacia el pasillo)
    mejor = None
    for sg in (1, -1):
        a_out = lx * sg
        for dO in (2.6, 3.2, 2.2, 3.8):
            O = C + a_out * (Lm + dO)
            dd = dist_en(*O)
            if dd >= CLEAR and (mejor is None or dd > mejor[0] + 0.3): mejor = (dd, a_out, O); break
    if mejor is None: fallas.append((p['id'], 'sin pasillo')); continue
    _, a_out, O = mejor
    M = C + a_out * Lm
    t0v = dir_pasillo(*O)
    if t0v is None: fallas.append((p['id'], 'sin dirección de pasillo')); continue
    t0v = np.array(t0v)
    heading = math.atan2(-a_out[0], -a_out[1])   # estacionado de frente (trompa hacia adentro)
    reg = {'s': p['sector'], 'c': r2([C])[0], 'h': round(heading, 4), 'in': {}, 'out': {}}

    # ---------- ENTRADA ----------
    cand_in = []
    for k in ins:
        D, P, (ax, az) = DJ_IN[k]
        for sgt in (1, -1):
            t = t0v * sgt
            for back in (3.0, 2.2, 3.8):
                P0 = O - t * back; Pp = P0 - t * 3.0
                if not (libre_pt(*P0) and libre_pt(*Pp)): continue
                r, cc = celda(*Pp)
                if not np.isfinite(D[r, cc]): continue
                cmn = camino(D, P, *Pp)
                if not (sigue_sentido(cmn, Pp, t, True) and sin_horquilla([PRE_IN[k]] + cmn)): continue
                curva = bezier(P0, P0 + t * 2.2, M + a_out * 2.0, C)
                if any(en_otra_plaza(x, z, i) for x, z in curva): continue
                pen = 40.0 if float(np.dot(t, -a_out)) < -0.25 else 0.0     # en espiga: entrar a favor
                cand_in.append((float(D[r, cc]) + pen, k, Pp, P0, curva))
                break
    if not cand_in:
        # Respaldo (puntas de fila, pasillos que terminan, llegada lateral): el auto llega a un punto
        # P0 frente a la plaza y la curva final sigue la dirección real con la que llegó.
        for k in ins:
            D, P, (ax, az) = DJ_IN[k]
            hallado = False
            for s in (0.0, 1.5, -1.5, 3.0, -3.0, 4.5, -4.5):
                P0 = O + t0v * s
                if not libre_pt(*P0): continue
                r, cc = celda(*P0)
                if not np.isfinite(D[r, cc]): continue
                cmn = camino(D, P, *P0)
                if len(cmn) < 6: continue
                a = np.array(cmn, float)
                dl = np.hypot(*(a - a[-1]).T); j = np.nonzero(dl >= 2.5)[0]
                if len(j) == 0: continue
                d_arr = a[-1] - a[j[-1]]; d_arr /= np.linalg.norm(d_arr)
                if float(np.dot(d_arr, -a_out)) < -0.5: continue          # giro final de más de 120 grados
                curva = bezier(P0, P0 + d_arr * 2.2, M + a_out * 2.0, C)
                if any(en_otra_plaza(x, z, i) for x, z in curva): continue
                if any(np.hypot(x - C[0], z - C[1]) > Lm + 0.3 and dist_en(x, z) < 0.6 for x, z in curva): continue
                if not sin_horquilla([PRE_IN[k]] + cmn + [tuple(q) for q in curva[3::3]]): continue
                cand_in.append((float(D[r, cc]) + 15.0 + abs(s) * 2, k, P0, P0, curva))
                hallado = True; break
    if not cand_in: fallas.append((p['id'], 'entrada')); continue
    por_ancla = {}
    for cnd in sorted(cand_in, key=lambda x: x[0]):
        por_ancla.setdefault(cnd[1], cnd)
    if elegir_mejor:
        b = min(por_ancla.values(), key=lambda x: x[0]); por_ancla = {b[1]: b}
    if not elegir_mejor and len(por_ancla) < len(ins): fallas.append((p['id'], 'entrada parcial ' + str(len(por_ancla))))
    for k, (costo, _, Pp, P0, curva) in por_ancla.items():
        D, P, (ax, az) = DJ_IN[k]
        cam = camino(D, P, *Pp)
        cam = rdp(suavizar(cam), 0.08)
        cam[0] = (ax, az)
        pasillo = a_la_derecha(cam)
        full = np.r_[pasillo, [P0], curva[1:]] if np.hypot(*(np.array(Pp) - P0)) > 0.1 else np.r_[pasillo, curva[1:]]
        full = rdp(full, 0.04)
        reg['in'][k] = {'p': r2(full), 'l': round(float(costo), 1)}

    # ---------- SALIDA (marcha atrás + pasillo) ----------
    cand_out = []
    for k in outs:
        D, P, (ax, az) = DJ_OUT[k]
        for sgd in (1, -1):
            d = t0v * sgd
            for rb in (2.4, 1.8, 3.0):
                R = O - d * rb; S = R + d * 3.0
                if not (libre_pt(*R) and libre_pt(*S)): continue
                r, cc = celda(*S)
                if not np.isfinite(D[r, cc]): continue
                cmn = camino(D, P, *S)[::-1]
                if not (sigue_sentido(cmn, S, d, False) and sin_horquilla(cmn + [POST_OUT[k]])): continue
                rev = bezier(C, M + a_out * 0.8, R + d * 2.0, R)
                if any(en_otra_plaza(x, z, i) for x, z in rev): continue
                pen = 40.0 if float(np.dot(d, -a_out)) < -0.25 else 0.0
                cand_out.append((float(D[r, cc]) + pen, k, R, S, rev))
                break
    por_ancla = {}
    for cnd in sorted(cand_out, key=lambda x: x[0]):
        por_ancla.setdefault(cnd[1], cnd)
    if not por_ancla: fallas.append((p['id'], 'salida')); continue
    if elegir_mejor:
        b = min(por_ancla.values(), key=lambda x: x[0]); por_ancla = {b[1]: b}
    if not elegir_mejor and len(por_ancla) < len(outs): fallas.append((p['id'], 'salida parcial ' + str(len(por_ancla))))
    for k, (costo, _, R, S, rev) in por_ancla.items():
        D, P, (ax, az) = DJ_OUT[k]
        cam = camino(D, P, *S)[::-1]            # de S al ancla
        cam = rdp(suavizar(cam), 0.08)
        cam[-1] = (ax, az)
        pasillo = a_la_derecha(cam, taper_ini=3.0, taper_fin=2.5)
        fwd = np.r_[[R], pasillo]
        reg['out'][k] = {'r': r2(rdp(rev, 0.03)), 'f': r2(rdp(fwd, 0.04)), 'l': round(float(costo), 1)}
    salida['plazas'][p['id']] = reg

print('plazas con camino:', len(salida['plazas']), ' fallas:', len(fallas))
for f in fallas: print('  ', f)
json.dump(salida, open(OUT, 'w', encoding='utf-8'), separators=(',', ':'))
print('escrito', OUT, os.path.getsize(OUT) // 1024, 'KB')
