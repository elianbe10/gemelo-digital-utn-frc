import json
import math
import os
import pypdfium2 as pdfium

U0, V0 = 882, 1179
X0, Z0 = -13.79, -8.66
PX_M = 21.125
EX_U, EX_V = -0.5710, 0.8209
EZ_U, EZ_V = -0.8209, -0.5710


def uv_a_mundo(u, v):
    """Convierte coordenadas (u, v) de PLANIMETIRA.pdf a mundo 3D (x, z) en metros."""
    du = u - U0
    dv = v - V0
    x = X0 + (du * EX_U + dv * EX_V) / PX_M
    z = Z0 + (du * EZ_U + dv * EZ_V) / PX_M
    return [round(x, 2), round(z, 2)]


def linspace(a, b, n):
    if n <= 1:
        return [a]
    return [a + (b - a) * i / (n - 1) for i in range(n)]


# Exportar planimetria_campus.png para el calco CAD 1:1 en el suelo 3D
pdf_path = os.path.join('3. Trabajo', 'modelado_facultad', 'planos', 'PLANIMETIRA.pdf')
png_out = os.path.join('3. Trabajo', 'modelado_facultad', 'planos', 'planimetria_campus.png')
if os.path.exists(pdf_path) and not os.path.exists(png_out):
    pdf = pdfium.PdfDocument(pdf_path)
    img = pdf[0].render(scale=4, rotation=0).to_pil()
    img.save(png_out)
    print(f'Rendered CAD ground overlay: {png_out} ({img.size})')

# Orientaciones exactas de dársena en el plano (u, v)
ROT_V = round(math.atan2(-EZ_V, EX_V), 4)
ROT_U = round(math.atan2(-EZ_U, EX_U), 4)
ROT_DIAG = round(ROT_V + math.pi / 4, 4)

sectores = [
    {
        'id': 'cruz_roja_frontal',
        'nombre': 'Playa Principal Sur - Av. Cruz Roja y Auditorio',
        'tipo': 'Superficie / Descubierto',
        'capacidad_nominal': 310,
        'distancia_central_m': 35,
        'estado_critico': 'Saturación en pico de ingreso; regulada por Garita Cruz Roja (Carriles CR-1 y CR-2)',
        'poligono': [
            uv_a_mundo(60, 2780),
            uv_a_mundo(2540, 2780),
            uv_a_mundo(2540, 4190),
            uv_a_mundo(60, 4190)
        ]
    },
    {
        'id': 'cruz_roja_cubierto',
        'nombre': 'Sector Oeste - Cubierto Autos y Motos/Bicis (Guardia / AVEIT)',
        'tipo': 'Semicubierto (Tinglado)',
        'capacidad_nominal': 60,
        'distancia_central_m': 65,
        'estado_critico': '20 plazas cubiertas de autos + 40 dársenas cubiertas de motos/bicis junto a Garita Maestro López',
        'poligono': [
            uv_a_mundo(-830, 3710),
            uv_a_mundo(-20, 3710),
            uv_a_mundo(-20, 4160),
            uv_a_mundo(-830, 4160)
        ]
    },
    {
        'id': 'este_soro_sueldo',
        'nombre': 'Playa Este - Edificios Soro, Sueldo, Laboratorios y Comedor',
        'tipo': 'Superficie / Descubierto',
        'capacidad_nominal': 296,
        'distancia_central_m': 75,
        'estado_critico': 'Gran pulmón Este (296 plazas) conectado directo al ingreso de Garita Cruz Roja',
        'poligono': [
            uv_a_mundo(2620, 1420),
            uv_a_mundo(4420, 1420),
            uv_a_mundo(4420, 4170),
            uv_a_mundo(2620, 4170)
        ]
    },
    {
        'id': 'norte_gallardo_malvinas',
        'nombre': 'Playa Norte - Edificios Dr. Gallardo y Malvinas',
        'tipo': 'Superficie / Descubierto',
        'capacidad_nominal': 64,
        'distancia_central_m': 110,
        'estado_critico': '64 plazas en cabecera Norte conectadas con Playa Este por el camino trasero entre Maders y Planta Piloto',
        'poligono': [
            [-69.0, -10.5],
            [-93.5, -10.5],
            [-93.5, -61.0],
            [-69.0, -61.0]
        ]
    }
]

plazas = []


def agregar_plaza(pid, sector, subzona, xm, zm, rot, ancho=2.35, largo=4.65, tipo_vehiculo='auto'):
    plazas.append({
        'id': pid,
        'sector': sector,
        'subzona': subzona,
        'x': round(xm, 2),
        'z': round(zm, 2),
        'rot': rot,
        'ancho': ancho,
        'largo': largo,
        'tipo_vehiculo': tipo_vehiculo
    })


# =========================================================================
# 1. SECTOR SUR / FRONTAL AV. CRUZ ROJA Y AUDITORIO (310 plazas contiguas)
# =========================================================================
# 1.1. Batería Oeste Auditorio (2 columnas x 11 = 22 plazas contiguas, numeradas 1 a 22 en plano)
for col_i, u in enumerate([280, 480], start=1):
    for fil_i, v in enumerate(linspace(2840, 3400, 11), start=1):
        xm, zm = uv_a_mundo(u, v)
        agregar_plaza(f'CRF-AO{col_i}-{fil_i:02d}', 'cruz_roja_frontal', 'Batería Oeste Auditorio', xm, zm, ROT_U)

# 1.2. Hilera Sur Auditorio (12 plazas verticales contiguas)
for idx, u in enumerate(linspace(680, 1210, 12), start=1):
    xm, zm = uv_a_mundo(u, 3365)
    agregar_plaza(f'CRF-AUD-{idx:02d}', 'cruz_roja_frontal', 'Hilera Sur Auditorio', xm, zm, ROT_V)

# 1.3. Baterías entre Auditorio y Edificio de Laboratorios (6 columnas x 11 + 1 columna x 12 = 78 plazas)
for col_i, u in enumerate([1330, 1520, 1620, 1820, 1920, 2220], start=1):
    for fil_i, v in enumerate(linspace(2840, 3400, 11), start=1):
        xm, zm = uv_a_mundo(u, v)
        agregar_plaza(f'CRF-AL{col_i}-{fil_i:02d}', 'cruz_roja_frontal', 'Entre Auditorio y Laboratorios', xm, zm, ROT_U)

for fil_i, v in enumerate(linspace(2830, 3415, 12), start=1):
    xm, zm = uv_a_mundo(2420, v)
    agregar_plaza(f'CRF-AL7-{fil_i:02d}', 'cruz_roja_frontal', 'Batería Sur Laboratorios Este', xm, zm, ROT_U)

# 1.4. Gran Playón Arbolado Av. Cruz Roja (18 columnas x 11 = 198 plazas contiguas)
cols_playon_cr = [
    90, 280, 375, 555, 650, 830, 925, 1105, 1200,
    1380, 1475, 1655, 1750, 1930, 2025, 2205, 2300, 2480
]
for col_i, u in enumerate(cols_playon_cr, start=1):
    for fil_i, v in enumerate(linspace(3655, 4145, 11), start=1):
        xm, zm = uv_a_mundo(u, v)
        agregar_plaza(f'CRF-P{col_i:02d}-{fil_i:02d}', 'cruz_roja_frontal', f'Playón Cruz Roja Isla {(col_i+1)//2}', xm, zm, ROT_U)

# =========================================================================
# 2. SECTOR OESTE CUBIERTO: AUTOS (20) + MOTOS Y BICICLETAS (40) = 60 plazas
# =========================================================================
# 2.1. Estacionamiento Cubierto de Autos (al oeste de Servicios Generales: 2 x 10 = 20 plazas)
for fil_i, v in enumerate([3765, 3835], start=1):
    for col_i, u in enumerate(linspace(-800, -570, 10), start=1):
        xm, zm = uv_a_mundo(u, v)
        agregar_plaza(f'CRC-A{fil_i}-{col_i:02d}', 'cruz_roja_cubierto', 'Estacionamiento Cubierto de Autos', xm, zm, ROT_V, ancho=2.25, largo=4.45, tipo_vehiculo='auto')

# 2.2. Estacionamiento Cubierto de Bicicletas y Motos (al sur de Servicios Generales: 2 x 20 = 40 plazas)
for fil_i, v in enumerate([3845, 4055], start=1):
    for col_i, u in enumerate(linspace(-540, -50, 20), start=1):
        xm, zm = uv_a_mundo(u, v)
        agregar_plaza(f'CRC-M{fil_i}-{col_i:02d}', 'cruz_roja_cubierto', 'Estacionamiento Cubierto Motos y Bicis', xm, zm, ROT_V, ancho=1.20, largo=2.35, tipo_vehiculo='moto')

# =========================================================================
# 3. PLAYA ESTE — LABORATORIOS, SUELDO, SORO Y COMEDOR (296 plazas)
# =========================================================================
# 3.1. Corredor entre Laboratorios y Soro/Comedor (18 + 12 + 26 = 56 plazas)
for idx, v in enumerate(linspace(2030, 2550, 10), start=1):
    xm, zm = uv_a_mundo(2655, v)
    agregar_plaza(f'EST-LABN-{idx:02d}', 'este_soro_sueldo', 'Lateral Este Laboratorios Norte', xm, zm, ROT_U)
for idx, v in enumerate(linspace(2960, 3380, 8), start=1):
    xm, zm = uv_a_mundo(2655, v)
    agregar_plaza(f'EST-LABS-{idx:02d}', 'este_soro_sueldo', 'Lateral Este Laboratorios Sur', xm, zm, ROT_U)

for idx, v in enumerate(linspace(2100, 2540, 6), start=1):
    xm, zm = uv_a_mundo(2835, v)
    agregar_plaza(f'EST-45N-{idx:02d}', 'este_soro_sueldo', 'Isleta Central 45° Norte', xm, zm, ROT_DIAG)
for idx, v in enumerate(linspace(3000, 3400, 6), start=1):
    xm, zm = uv_a_mundo(2835, v)
    agregar_plaza(f'EST-45S-{idx:02d}', 'este_soro_sueldo', 'Isleta Central 45° Sur', xm, zm, ROT_DIAG)

for idx, v in enumerate(linspace(1860, 2640, 14), start=1):
    xm, zm = uv_a_mundo(3005, v)
    agregar_plaza(f'EST-SORW-{idx:02d}', 'este_soro_sueldo', 'Frente Oeste Edificio Soro', xm, zm, ROT_U)
for idx, v in enumerate(linspace(2960, 3380, 8), start=1):
    xm, zm = uv_a_mundo(3005, v)
    agregar_plaza(f'EST-COMW-{idx:02d}', 'este_soro_sueldo', 'Frente Oeste Comedor', xm, zm, ROT_U)
for idx, v in enumerate(linspace(3660, 3830, 4), start=1):
    xm, zm = uv_a_mundo(2995, v)
    agregar_plaza(f'EST-ACC-{idx:02d}', 'este_soro_sueldo', 'Dársena Acceso Garita Cruz Roja', xm, zm, ROT_U)

# 3.2. Frente Este de Edificio Ing. Soro (14 plazas)
for idx, v in enumerate(linspace(1940, 2650, 14), start=1):
    xm, zm = uv_a_mundo(3615, v)
    agregar_plaza(f'EST-SORE-{idx:02d}', 'este_soro_sueldo', 'Frente Este Edificio Soro', xm, zm, ROT_U)

# 3.3. Baterías Norte de Edificio Ing. Sueldo (20 + 10 = 30 plazas)
for fil_i, v in enumerate([1475, 1565], start=1):
    for col_i, u in enumerate(linspace(3440, 3960, 10), start=1):
        xm, zm = uv_a_mundo(u, v)
        agregar_plaza(f'EST-SUN{fil_i}-{col_i:02d}', 'este_soro_sueldo', 'Isla Norte Edificio Sueldo', xm, zm, ROT_V)
for col_i, u in enumerate(linspace(3440, 3920, 10), start=1):
    xm, zm = uv_a_mundo(u, 1775)
    agregar_plaza(f'EST-SUS-{col_i:02d}', 'este_soro_sueldo', 'Frente Norte Edificio Sueldo', xm, zm, ROT_V)

# 3.4. Baterías Verticales al Este de Soro (30 + 16 + 20 = 66 plazas)
for col_i, u in enumerate([3885, 3975], start=1):
    for fil_i, v in enumerate(linspace(1810, 2540, 15), start=1):
        xm, zm = uv_a_mundo(u, v)
        agregar_plaza(f'EST-VC{col_i}-{fil_i:02d}', 'este_soro_sueldo', 'Batería Central Este Soro', xm, zm, ROT_U)
for col_i, u in enumerate([4235, 4325], start=1):
    for fil_i, v in enumerate(linspace(1510, 1910, 8), start=1):
        xm, zm = uv_a_mundo(u, v)
        agregar_plaza(f'EST-VNE1{col_i}-{fil_i:02d}', 'este_soro_sueldo', 'Batería Noreste Superior', xm, zm, ROT_U)
for col_i, u in enumerate([4235, 4325], start=1):
    for fil_i, v in enumerate(linspace(2060, 2570, 10), start=1):
        xm, zm = uv_a_mundo(u, v)
        agregar_plaza(f'EST-VNE2{col_i}-{fil_i:02d}', 'este_soro_sueldo', 'Batería Noreste Inferior', xm, zm, ROT_U)

# 3.5. Baterías Horizontales Sur-Este (16 + 20 + 10 + 24 + 38 + 22 = 130 plazas)
for fil_i, v in enumerate([2810, 2900], start=1):
    for col_i, u in enumerate(linspace(3970, 4380, 8), start=1):
        xm, zm = uv_a_mundo(u, v)
        agregar_plaza(f'EST-HSE1{fil_i}-{col_i:02d}', 'este_soro_sueldo', 'Batería Este Comedor Superior', xm, zm, ROT_V)
for fil_i, v in enumerate([3155, 3245], start=1):
    for col_i, u in enumerate(linspace(3860, 4380, 10), start=1):
        xm, zm = uv_a_mundo(u, v)
        agregar_plaza(f'EST-HSE2{fil_i}-{col_i:02d}', 'este_soro_sueldo', 'Batería Este Comedor Media', xm, zm, ROT_V)
for col_i, u in enumerate(linspace(3080, 3600, 10), start=1):
    xm, zm = uv_a_mundo(u, 3485)
    agregar_plaza(f'EST-COMS-{col_i:02d}', 'este_soro_sueldo', 'Hilera Sur Comedor', xm, zm, ROT_V)
for fil_i, v in enumerate([3450, 3540], start=1):
    for col_i, u in enumerate(linspace(3690, 4380, 12), start=1):
        xm, zm = uv_a_mundo(u, v)
        agregar_plaza(f'EST-HSE3{fil_i}-{col_i:02d}', 'este_soro_sueldo', 'Batería Sur-Este Intermedia', xm, zm, ROT_V)
for fil_i, v in enumerate([3775, 3865], start=1):
    for col_i, u in enumerate(linspace(3240, 4280, 19), start=1):
        xm, zm = uv_a_mundo(u, v)
        agregar_plaza(f'EST-HSE4{fil_i}-{col_i:02d}', 'este_soro_sueldo', 'Gran Isla Sur Cruz Roja Este', xm, zm, ROT_V)
for col_i, u in enumerate(linspace(3080, 4340, 22), start=1):
    xm, zm = uv_a_mundo(u, 4105)
    agregar_plaza(f'EST-CRSUR-{col_i:02d}', 'este_soro_sueldo', 'Hilera Frentista Sur Cruz Roja', xm, zm, ROT_V)

# =========================================================================
# 4. PLAYA NORTE — EDIFICIOS DR. GALLARDO Y MALVINAS (64 plazas)
# =========================================================================
# 4.1. Dársenas junto a Edificio Dr. Gallardo (5 plazas)
for idx, xm in enumerate(linspace(-73.5, -87.5, 5), start=1):
    agregar_plaza(f'NOR-GAL-{idx:02d}', 'norte_gallardo_malvinas', 'Frente SE Edificio Gallardo', xm, -12.5, round(math.pi / 2, 4))

# 4.2. Hilera 1 junto a vereda NE de Edificio Malvinas (5 + 11 = 16 plazas)
for idx, zm in enumerate(linspace(-20.2, -29.8, 5), start=1):
    agregar_plaza(f'NOR-MAL1-{idx:02d}', 'norte_gallardo_malvinas', 'Lateral NE Malvinas Tramo 1', -71.6, zm, 0.0)
for idx, zm in enumerate(linspace(-34.8, -59.5, 11), start=1):
    agregar_plaza(f'NOR-MAL2-{idx:02d}', 'norte_gallardo_malvinas', 'Lateral NE Malvinas Tramo 2', -71.6, zm, 0.0)

# 4.3. Isla Doble Central Playa Norte (2 x 14 = 28 plazas)
for fil_i, xm in enumerate([-79.0, -83.3], start=1):
    for idx, zm in enumerate(linspace(-19.5, -59.5, 14), start=1):
        agregar_plaza(f'NOR-CEN{fil_i}-{idx:02d}', 'norte_gallardo_malvinas', f'Isla Central Norte {fil_i}', xm, zm, 0.0)

# 4.4. Hilera Exterior Noreste (15 plazas)
for idx, zm in enumerate(linspace(-19.2, -59.5, 15), start=1):
    agregar_plaza(f'NOR-EXT-{idx:02d}', 'norte_gallardo_malvinas', 'Hilera Exterior Noreste', -90.6, zm, 0.0)


# =========================================================================
# ESPECIFICACIÓN TÉCNICA DE LAS 2 GARITAS, 4 CARRILES Y 8 CÁMARAS ALPR (JC)
# =========================================================================
garitas = {
    'garita_cruz_roja': {
        'id': 'garita_cruz_roja',
        'nombre': 'Garita Av. Cruz Roja Argentina (Nodo Sur)',
        'ubicacion_texto': 'Pórtico de Ingreso/Egreso con Casilla Central y Conos en Flancos',
        'centro': uv_a_mundo(2835, 3930),
        'casilla': uv_a_mundo(2835, 3930),
        'rot': ROT_V,
        'carriles': [
            {
                'id': 'CR-1',
                'nombre': 'Carril 1 (Izq. bajo techo)',
                'rol_2_2': 'OUT',
                'rol_3_1': 'OUT',
                'rol_1_3': 'OUT',
                'centro': uv_a_mundo(2775, 3930),
                'loop': uv_a_mundo(2775, 3790),
                'barrera': uv_a_mundo(2775, 3875),
                'display': uv_a_mundo(2775, 3860),
                'camaras': [
                    {'id': 'CR-C3', 'etiqueta': 'C3: C1 FRENTE (Autos)', 'pos': uv_a_mundo(2822, 4005), 'target': uv_a_mundo(2775, 3790), 'color': '#ef4444'},
                    {'id': 'CR-C4', 'etiqueta': 'C4: C1 ATRÁS (Motos)', 'pos': uv_a_mundo(2745, 3650), 'target': uv_a_mundo(2775, 3790), 'color': '#f59e0b'}
                ]
            },
            {
                'id': 'CR-2',
                'nombre': 'Carril 2 (Der. bajo techo)',
                'rol_2_2': 'IN',
                'rol_3_1': 'IN',
                'rol_1_3': 'IN',
                'centro': uv_a_mundo(2895, 3930),
                'loop': uv_a_mundo(2895, 4065),
                'barrera': uv_a_mundo(2895, 3985),
                'totem': uv_a_mundo(2856, 3960),
                'camaras': [
                    {'id': 'CR-C1', 'etiqueta': 'C1: C2 FRENTE (Autos)', 'pos': uv_a_mundo(2862, 3865), 'target': uv_a_mundo(2895, 4065), 'color': '#22c55e'},
                    {'id': 'CR-C2', 'etiqueta': 'C2: C2 ATRÁS (Motos)', 'pos': uv_a_mundo(2945, 4185), 'target': uv_a_mundo(2895, 4065), 'color': '#38bdf8'}
                ]
            }
        ],
        'conos_ampliacion': [
            uv_a_mundo(2615, 3930), uv_a_mundo(2648, 3930), uv_a_mundo(2681, 3930), uv_a_mundo(2714, 3930),
            uv_a_mundo(2965, 3930), uv_a_mundo(2998, 3930), uv_a_mundo(3031, 3930), uv_a_mundo(3064, 3930)
        ]
    },
    'garita_maestro_lopez': {
        'id': 'garita_maestro_lopez',
        'nombre': 'Garita / Barreras Calle Maestro Marcelo López (Zona GUARDIA)',
        'ubicacion_texto': 'Pavimento de Hormigón entre Guardia/DASUTEN y Servicios Generales',
        'centro': uv_a_mundo(-270, 3060),
        'isla_central': uv_a_mundo(-270, 3060),
        'porton_calle': uv_a_mundo(-1020, 3060),
        'rot': ROT_U,
        'carriles': [
            {
                'id': 'ML-1',
                'nombre': 'Carril ML-1 (Inferior · Contiguo a Servicios Grales)',
                'rol_2_2': 'IN',
                'rol_3_1': 'IN',
                'rol_1_3': 'OUT',
                'centro': uv_a_mundo(-270, 3110),
                'loop': uv_a_mundo(-315, 3110),
                'barrera': uv_a_mundo(-250, 3110),
                'totem': uv_a_mundo(-295, 3060),
                'camaras': [
                    {'id': 'ML-C1', 'etiqueta': 'C1: IN FRENTE (Autos)', 'pos': uv_a_mundo(-110, 3110), 'target': uv_a_mundo(-315, 3110), 'color': '#22c55e'},
                    {'id': 'ML-C2', 'etiqueta': 'C2: IN ATRÁS (Motos)', 'pos': uv_a_mundo(-510, 3110), 'target': uv_a_mundo(-315, 3110), 'color': '#38bdf8'}
                ]
            },
            {
                'id': 'ML-2',
                'nombre': 'Carril ML-2 (Superior · Reversible a 2ª Entrada 08:00 hs)',
                'rol_2_2': 'OUT',
                'rol_3_1': 'IN',
                'rol_1_3': 'OUT',
                'centro': uv_a_mundo(-270, 3005),
                'loop': uv_a_mundo(-225, 3005),
                'barrera': uv_a_mundo(-250, 3005),
                'display': uv_a_mundo(-250, 3060),
                'camaras': [
                    {'id': 'ML-C3', 'etiqueta': 'C3: FRENTE (Carril 2 OUT/REV)', 'pos': uv_a_mundo(-460, 3005), 'target': uv_a_mundo(-225, 3005), 'color': '#ef4444'},
                    {'id': 'ML-C4', 'etiqueta': 'C4: ATRÁS (Motos C2)', 'pos': uv_a_mundo(-30, 3005), 'target': uv_a_mundo(-225, 3005), 'color': '#f59e0b'}
                ]
            }
        ]
    }
}

modos_mareales = {
    'modo_2_2': {
        'id': 'modo_2_2',
        'titulo': 'Modo 2-2 (Valle / Operación Equilibrada)',
        'franja': 'Horario intermedio y fines de semana',
        'ml_1': 'ENTRADA',
        'ml_2': 'SALIDA',
        'cr_1': 'SALIDA (Izq)',
        'cr_2': 'ENTRADA (Der)',
        'resumen': '2 Entradas (ML-1 + CR-2) · 2 Salidas (ML-2 + CR-1)'
    },
    'modo_3_1': {
        'id': 'modo_3_1',
        'titulo': 'Modo 3-1 (Pico Ingreso · 07:15–09:00 y 18:00–19:30 hs)',
        'franja': 'Ingreso masivo matutino (08:00 hs) y vespertino',
        'ml_1': 'ENTRADA 1',
        'ml_2': 'ENTRADA 2 (Revertido a IN)',
        'cr_1': 'SALIDA ÚNICA (Izq)',
        'cr_2': 'ENTRADA 3 (Der)',
        'resumen': '3 Entradas Simultáneas (ML-1 + ML-2 + CR-2) · 1 Salida (CR-1)'
    },
    'modo_1_3': {
        'id': 'modo_1_3',
        'titulo': 'Modo 1-3 (Pico Egreso · 12:45–14:00 y 21:30–23:00 hs)',
        'franja': 'Desalojo acelerado al cierre de turnos académicos',
        'ml_1': 'SALIDA 1 (Revertido a OUT)',
        'ml_2': 'SALIDA 2',
        'cr_1': 'SALIDA 3 (Izq)',
        'cr_2': 'ENTRADA ÚNICA (Der)',
        'resumen': '1 Entrada (CR-2) · 3 Salidas Simultáneas (ML-1 + ML-2 + CR-1)'
    }
}

accesos = [
    {
        'id': 'ingreso_cruz_roja',
        'nombre': 'Garita Av. Cruz Roja (Carriles CR-1 y CR-2 bajo pórtico)',
        'tipo': 'Garita Principal 2 Carriles + Conos en Flancos',
        'coordenadas': uv_a_mundo(2835, 3930),
        'control': '4 Cámaras ALPR + 2 Barreras Rápidas 1.2s + Tótem ESC/POS + Solutia',
        'prioridad': 1
    },
    {
        'id': 'acceso_marcelo_lopez',
        'nombre': 'Garita Maestro Marcelo López (Zona GUARDIA · Carriles ML-1 y ML-2)',
        'tipo': 'Garita Reversible 2 Carriles',
        'coordenadas': uv_a_mundo(-270, 3060),
        'control': '4 Cámaras ALPR + 2 Barreras Rápidas 1.2s + Tótem Isla Central + Solutia',
        'prioridad': 2
    }
]

# Rutas viales 100% sobre Pavimento de Hormigón real (sin cruzar ningún edificio)
vias_circulacion = {
    'av_cruz_roja_oeste_este': [
        uv_a_mundo(-1450, 4330),
        uv_a_mundo(2840, 4330),
        uv_a_mundo(4500, 4330)
    ],
    'av_cruz_roja_este_oeste': [
        uv_a_mundo(4500, 4420),
        uv_a_mundo(2895, 4420),
        uv_a_mundo(-1450, 4420)
    ],
    # Entrada por Cruz Roja Carril 2 (Derecha) hacia Playa Frontal
    'cr2_ingreso_a_frontal': [
        uv_a_mundo(3900, 4330),
        uv_a_mundo(2895, 4330),
        uv_a_mundo(2895, 4065),
        uv_a_mundo(2895, 3540),
        uv_a_mundo(1400, 3540),
        uv_a_mundo(200, 3540)
    ],
    # Entrada por Cruz Roja Carril 2 (Derecha) hacia Playa Este (Soro / Sueldo / Comedor)
    'cr2_ingreso_a_este': [
        uv_a_mundo(3900, 4330),
        uv_a_mundo(2895, 4330),
        uv_a_mundo(2895, 4065),
        uv_a_mundo(2895, 1890),
        uv_a_mundo(3740, 1890),
        uv_a_mundo(3740, 3650)
    ],
    # Conexión Playa Este <-> Playa Norte por el camino trasero entre Edificio Maders/Sueldo y Planta Piloto
    'cr2_conector_a_playa_norte': [
        uv_a_mundo(3900, 4330),
        uv_a_mundo(2895, 4330),
        uv_a_mundo(2895, 4065),
        uv_a_mundo(2895, 1890),
        uv_a_mundo(4080, 1890),
        uv_a_mundo(4080, 1310),
        uv_a_mundo(3160, 1310),
        uv_a_mundo(2990, 1245),
        uv_a_mundo(2830, 1135),
        uv_a_mundo(2420, 725),
        uv_a_mundo(1760, 255)
    ],
    'norte_salida_por_conector_a_cr1': [
        uv_a_mundo(1760, 255),
        uv_a_mundo(2420, 725),
        uv_a_mundo(2830, 1135),
        uv_a_mundo(2990, 1245),
        uv_a_mundo(3160, 1310),
        uv_a_mundo(4080, 1310),
        uv_a_mundo(4080, 1890),
        uv_a_mundo(2775, 1890),
        uv_a_mundo(2775, 3790),
        uv_a_mundo(2775, 4330),
        uv_a_mundo(800, 4330)
    ],
    # Salida por Cruz Roja Carril 1 (Izquierda) hacia Av. Cruz Roja
    'cr1_salida_a_avenida': [
        uv_a_mundo(1200, 3540),
        uv_a_mundo(2775, 3540),
        uv_a_mundo(2775, 3790),
        uv_a_mundo(2775, 4330),
        uv_a_mundo(800, 4330)
    ],
    # Entrada por Maestro López Carril ML-1 (Inferior) rodeando Servicios Generales por el Este
    'ml1_ingreso_a_campus': [
        uv_a_mundo(-1120, 3110),
        uv_a_mundo(-315, 3110),
        uv_a_mundo(80, 3110),
        uv_a_mundo(80, 3540),
        uv_a_mundo(1500, 3540)
    ],
    # Entrada por Maestro López Carril ML-1 hacia Estacionamiento Cubierto Autos/Motos (por el Oeste de Servicios Generales)
    'ml1_ingreso_a_cubierto': [
        uv_a_mundo(-1120, 3110),
        uv_a_mundo(-315, 3110),
        uv_a_mundo(-80, 3110),
        uv_a_mundo(-680, 3110),
        uv_a_mundo(-680, 3690)
    ],
    # Carril ML-2 en Modo Salida (2-2 y 1-3): desde el corredor central hacia Calle Maestro Marcelo López
    'ml2_salida_a_calle': [
        uv_a_mundo(1200, 3540),
        uv_a_mundo(80, 3540),
        uv_a_mundo(80, 3005),
        uv_a_mundo(-225, 3005),
        uv_a_mundo(-1120, 3005)
    ],
    # Carril ML-2 en Modo 3-1 (Revertido a 2ª Entrada en pico de 08:00 hs)
    'ml2_ingreso_reversible': [
        uv_a_mundo(-1120, 3005),
        uv_a_mundo(-225, 3005),
        uv_a_mundo(80, 3005),
        uv_a_mundo(80, 3540),
        uv_a_mundo(1900, 3540)
    ],
    # Carril ML-1 en Modo 1-3 (Revertido a Salida en pico de egreso)
    'ml1_salida_reversible': [
        uv_a_mundo(1500, 3540),
        uv_a_mundo(80, 3540),
        uv_a_mundo(80, 3110),
        uv_a_mundo(-315, 3110),
        uv_a_mundo(-1120, 3110)
    ]
}

escenarios = {
    'normal': {
        'id': 'normal',
        'titulo': 'Operación Normal ALPR Zero-Click (Modo 2-2)',
        'descripcion': 'Las 2 garitas (Cruz Roja y Maestro López) operan en Modo 2-2 (1 Entrada + 1 Salida c/u). Lectura convergente ALPR (Frente Autos + Atrás Motos) en < 400 ms y apertura Zero-Click con Solutia en < 1.5 s sin filas.',
        'modo_mareal_default': 'modo_2_2',
        'tasa_arribos_min': 6,
        'tiempo_respuesta_barrera_s': 1.2,
        'tiempo_busqueda_min': 1.4,
        'ocupacion_por_sector': {
            'cruz_roja_frontal': 54,
            'cruz_roja_cubierto': 68,
            'este_soro_sueldo': 42,
            'norte_gallardo_malvinas': 38
        },
        'ocupacion_global_pct': 49,
        'cola_cruz_roja': 0,
        'cola_maestro_lopez': 0,
        'estado_alerta': 'ZERO-CLICK FLUIDO (< 1.5s)',
        'color_semaforo': '#22c55e'
    },
    'congestión_sin_sistema': {
        'id': 'congestión_sin_sistema',
        'titulo': 'Problema Actual: Carga Manual con Clics + Deadlock sin Saldo',
        'descripcion': 'Sin ALPR ni Solutia: la carga manual agrega 4 a 8 s por vehículo. Cuando un auto no tiene saldo o no está registrado, se detiene frente a la barrera cerrada (Deadlock) trabando el carril y generando colas sobre Av. Cruz Roja y Calle Maestro Marcelo López.',
        'modo_mareal_default': 'modo_2_2',
        'tasa_arribos_min': 18,
        'tiempo_respuesta_barrera_s': 7.8,
        'tiempo_busqueda_min': 14.5,
        'ocupacion_por_sector': {
            'cruz_roja_frontal': 98,
            'cruz_roja_cubierto': 95,
            'este_soro_sueldo': 52,
            'norte_gallardo_malvinas': 45
        },
        'ocupacion_global_pct': 74,
        'cola_cruz_roja': 18,
        'cola_maestro_lopez': 14,
        'estado_alerta': 'DEADLOCK EN DÁRSENA (7.8s/auto)',
        'color_semaforo': '#ef4444'
    },
    'solucion_con_sistema': {
        'id': 'solucion_con_sistema',
        'titulo': 'Hora Pico con Solución Integral: ALPR + Solutia + Modo 3-1 Reversible',
        'descripcion': 'En hora pico (08:00 / 18:30 hs), Maestro López conmuta ambos carriles a ENTRADA (ML-1 + ML-2) mientras Cruz Roja mantiene 1 IN + 1 OUT (Modo 3-1). Política Zero-Click (< 1.5s), Pase de Cortesía en Descubierto vía WhatsApp para usuarios sin saldo y Ticket Térmico QR ESC/POS en tótem para visitantes.',
        'modo_mareal_default': 'modo_3_1',
        'tasa_arribos_min': 22,
        'tiempo_respuesta_barrera_s': 1.2,
        'tiempo_busqueda_min': 1.8,
        'ocupacion_por_sector': {
            'cruz_roja_frontal': 88,
            'cruz_roja_cubierto': 92,
            'este_soro_sueldo': 82,
            'norte_gallardo_malvinas': 78
        },
        'ocupacion_global_pct': 85,
        'cola_cruz_roja': 1,
        'cola_maestro_lopez': 1,
        'estado_alerta': 'MODO 3-1 ACTIVO · PASE CORTESÍA',
        'color_semaforo': '#38bdf8'
    }
}

dataset = {
    'meta': {
        'sistema': 'Proyecto Playa de Estacionamiento ALPR + Solutia — Campus UTN FRC',
        'institucion': 'UTN Facultad Regional Córdoba · ASTID',
        'destinatarios': 'Secretaría Administrativa y Planeamiento Físico',
        'referencia_plano': 'PLANIMETRIA TERRENO UTN (730 Plazas · 2 Garitas · 4 Carriles Reversibles · 8 Cámaras ALPR)',
        'capacidad_total_autos': len(plazas),
        'cantidad_sectores': len(sectores)
    },
    'sectores': sectores,
    'garitas': garitas,
    'modos_mareales': modos_mareales,
    'accesos': accesos,
    'vias_circulacion': vias_circulacion,
    'escenarios': escenarios,
    'plazas': plazas
}

out_dir = os.path.join('3. Trabajo', 'modelado_facultad', 'modulos', 'estacionamiento', 'datos')
os.makedirs(out_dir, exist_ok=True)
out_path = os.path.join(out_dir, 'datos_estacionamiento.json')

with open(out_path, 'w', encoding='utf-8') as f:
    json.dump(dataset, f, indent=2, ensure_ascii=False)

print(f'Successfully generated {out_path}')
print(f'Total plazas: {len(plazas)}')
for s in sectores:
    c = sum(1 for p in plazas if p['sector'] == s['id'])
    print(f"  {s['nombre']}: {c} plazas")
