import * as THREE from 'three';

// Desvío lateral (+z, m) de Calle Maestro M. López para calzar con el cordón del plano (idéntica a dzCalleML() de core/js/entorno.js)
function dzCalleML(x) {
    if (x <= -115) return 0.4;
    if (x <= 156) return 0.4 + (x + 115) * (1.6 / 271);
    if (x >= 190.54) return 0;
    return 2.0 * (190.54 - x) / (190.54 - 156);
}
const zML = (z, x) => Math.round((z + dzCalleML(x)) * 100) / 100;

/**
 * ============================================================================
 * MOTOR DE TRÁFICO AUTÓNOMO ESTILO GTA (RAGE-like Traffic AI) — UTN FRC
 * ============================================================================
 * Pilares implementados:
 *  1. Grafo Dirigido de Carriles (Directed Waypoint & Spline Lane Graph)
 *     sobre Av. Cruz Roja Argentina, Calle Maestro Marcelo López, la Rotonda
 *     (6 arcos conectados + 3 entradas + 3 salidas reales) y accesos internos.
 *  2. Intelligent Driver Model (IDM) continuo: aceleración suave, distancia de
 *     seguridad bumper-to-bumper, time headway y propagación orgánica de ondas
 *     de frenado (luces de stop traseras en tiempo real).
 *  3. Reglas reales de Intersección y Spillback Emergente:
 *     - Ceda el paso al ingresar a la rotonda (prioridad para el anillo).
 *     - Chequeo de espacio aguas abajo (downstream spillback): si Maestro López
 *       se llena por la fila de la Garita ML en modo 2-2, los autos que quieren
 *       salir de la rotonda hacia Maestro López NO pueden salir y bloquean
 *       físicamente el anillo de la rotonda (Gridlock emergente real).
 *     - Al abrir 3-1 (doble carril en ML), los autos hacen cambio de carril
 *       hacia ML-2, drenan Maestro López y destraban toda la rotonda sola.
 *  4. Cinemática Pure-Pursuit con guiños intermitentes, luces de freno, faros,
 *     4 tipos de carrocería y Cámara de Persecución ("Chase Cam" estilo GTA).
 * ============================================================================
 */

const CAR_LENGTH = 4.65;
const MIN_GAP = 2.15; // Distancia mínima parachoques a parachoques en cola (m)
const OBB_HALF_L = 2.48; // Semi-largo físico protegido (impide cualquier solapamiento de chasis)
const OBB_HALF_W = 1.04; // Semi-ancho físico protegido

// Colores de autos como en un estacionamiento real (blanco, gris y negro dominan); [color, peso]
const COLORES_REALES = [
    [0xf1f5f9, 20], // blanco
    [0xe5e7eb, 6],  // blanco perla
    [0xa1a7b0, 15], // gris plata
    [0x5f6670, 12], // gris oscuro
    [0x16181d, 13], // negro
    [0x9f1d1d, 7],  // rojo
    [0x1e3a8a, 6],  // azul oscuro
    [0x2f6fcf, 3],  // azul
    [0x1f4d36, 3],  // verde oscuro
    [0xcbbd99, 4],  // beige
    [0x6b2a1a, 3],  // bordó
    [0x8a8f5a, 2],  // verde oliva
    [0xc2551c, 2],  // naranja
    [0xd9b44a, 1]   // amarillo
];
const PESO_COLORES = COLORES_REALES.reduce((a, c) => a + c[1], 0);
function colorRealista(rnd = Math.random) {
    let r = rnd() * PESO_COLORES;
    for (const [c, w] of COLORES_REALES) {
        if ((r -= w) <= 0) return c;
    }
    return COLORES_REALES[0][0];
}
// Generador pseudoaleatorio con semilla (la ocupación inicial de las playas es siempre la misma)
function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const ESTILOS_AUTO = ['sedan', 'suv', 'hatch', 'pickup'];
const ESTILOS_PESO = ['sedan', 'sedan', 'hatch', 'hatch', 'suv', 'suv', 'pickup'];
const MEDIO_LARGO_ESTILO = { sedan: 2.14, suv: 2.14, hatch: 1.87, pickup: 2.30 };

// Test exacto Separating Axis Theorem (SAT) en 2D para dos cajas orientadas (OBB)
function obbOverlap2D(ax, az, aAng, bx, bz, bAng, extraL = 0, extraW = 0) {
    const dx = bx - ax;
    const dz = bz - az;
    const maxR = (OBB_HALF_L + extraL) * 2 + 1.2;
    if (dx * dx + dz * dz > maxR * maxR) return false;

    const hlA = OBB_HALF_L + extraL, hwA = OBB_HALF_W + extraW;
    const hlB = OBB_HALF_L + extraL, hwB = OBB_HALF_W + extraW;

    // Eje frontal u = (sin(ang), cos(ang)), eje lateral v = (cos(ang), -sin(ang))
    const sa = Math.sin(aAng), ca = Math.cos(aAng);
    const sb = Math.sin(bAng), cb = Math.cos(bAng);

    const axes = [
        [sa, ca],
        [ca, -sa],
        [sb, cb],
        [cb, -sb]
    ];

    for (let i = 0; i < 4; i++) {
        const ux = axes[i][0], uz = axes[i][1];
        const distProj = Math.abs(dx * ux + dz * uz);
        const rA = hlA * Math.abs(sa * ux + ca * uz) + hwA * Math.abs(ca * ux - sa * uz);
        const rB = hlB * Math.abs(sb * ux + cb * uz) + hwB * Math.abs(cb * ux - sb * uz);
        if (distProj >= rA + rB) return false;
    }
    return true;
}

function ChaikinSmooth(pts, iterations = 2) {
    if (pts.length <= 2) return pts.map(p => [p[0], p[1]]);
    let curr = pts.map(p => [p[0], p[1]]);
    for (let it = 0; it < iterations; it++) {
        const next = [curr[0]];
        for (let i = 0; i < curr.length - 1; i++) {
            const p0 = curr[i];
            const p1 = curr[i + 1];
            next.push([0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]]);
            next.push([0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]]);
        }
        next.push(curr[curr.length - 1]);
        curr = next;
    }
    return curr;
}

function crearArcoRotonda(cx, cz, radio, degStart, degEnd, pasos = 10) {
    // Recorrido antihorario visto desde +Y: el ángulo disminuye de degStart a degEnd
    let a0 = (degStart * Math.PI) / 180;
    let a1 = (degEnd * Math.PI) / 180;
    while (a1 > a0) a1 -= Math.PI * 2;
    const pts = [];
    for (let i = 0; i <= pasos; i++) {
        const t = i / pasos;
        const a = a0 + (a1 - a0) * t;
        pts.push([cx + Math.cos(a) * radio, cz + Math.sin(a) * radio]);
    }
    return pts;
}

class LaneEdge {
    constructor(id, rawPts, opts = {}) {
        this.id = id;
        const pts = opts.raw ? rawPts : ChaikinSmooth(rawPts, opts.smooth ?? 2);
        this.pts = pts;
        this.segLengths = [];
        this.cumLengths = [0];
        let total = 0;
        for (let i = 0; i < pts.length - 1; i++) {
            const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
            this.segLengths.push(d);
            total += d;
            this.cumLengths.push(total);
        }
        this.length = Math.max(0.1, total);
        this.speedLimit = opts.speedLimit ?? 11.5; // m/s
        this.isRing = !!opts.isRing;
        this.yieldRingEdge = opts.yieldRingEdge || null; // ID del arco del anillo al que debe ceder paso
        this.gateId = opts.gateId || null;               // 'CR-2' | 'CR-1' | 'ML-1' | 'ML-2'
        this.turnSignal = opts.turnSignal || 0;          // -1 izq, +1 der, 0 recto
        this.queueKey = opts.queueKey || null;           // Para contadores de fila (CR_IN, ML1_IN, etc.)
        this.cars = [];                                  // Ordenados de menor s a mayor s (el último es el líder)
        this.mergeSiblings = [];                         // Aristas que terminan en el mismo punto (convergencia)
        this.divergeSiblings = [];                       // Aristas que nacen en el mismo punto (bifurcación)
        this.stopOffset = opts.loopPt ? this.projectPoint(opts.loopPt[0], opts.loopPt[1]) : (opts.stopOffset ?? null);
    }

    projectPoint(px, pz) {
        let bestS = 0;
        let bestDist = Infinity;
        for (let i = 0; i < this.pts.length - 1; i++) {
            const ax = this.pts[i][0], az = this.pts[i][1];
            const bx = this.pts[i + 1][0], bz = this.pts[i + 1][1];
            const dx = bx - ax, dz = bz - az;
            const len2 = dx * dx + dz * dz || 1e-6;
            const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
            const cx = ax + dx * t, cz = az + dz * t;
            const d = Math.hypot(px - cx, pz - cz);
            if (d < bestDist) {
                bestDist = d;
                bestS = this.cumLengths[i] + t * this.segLengths[i];
            }
        }
        return bestS;
    }

    sample(s) {
        const clamped = Math.max(0, Math.min(this.length, s));
        // Búsqueda lineal/binaria rápida sobre segmentos
        let idx = 0;
        while (idx < this.segLengths.length - 1 && this.cumLengths[idx + 1] < clamped) {
            idx++;
        }
        const segLen = this.segLengths[idx] || 0.001;
        const u = Math.max(0, Math.min(1, (clamped - this.cumLengths[idx]) / segLen));
        const a = this.pts[idx];
        const b = this.pts[idx + 1];
        return {
            x: a[0] + (b[0] - a[0]) * u,
            z: a[1] + (b[1] - a[1]) * u,
            ang: Math.atan2(b[0] - a[0], b[1] - a[1])
        };
    }
}

export function crearMotorTraficoGTA({
    scene,
    uvAMundo,
    rotondaCfg,
    getOrientacion,
    onDespachoGarita,
    onCambioEstadoColas,
    plazas = [],      // plazas del dataset (x, z, rot, ancho, largo, sector, tipo_vehiculo)
    caminos = {},     // caminos_plazas.json -> plazas: recorridos de entrada y salida de cada plaza
    onOcupacion       // ({ total, porSector, estados }) cada vez que cambia la ocupación real
}) {
    const grupoAutosGTA = new THREE.Group();
    grupoAutosGTA.name = 'trafico_gta';
    scene.add(grupoAutosGTA);

    const uv = (u, v) => {
        const p = uvAMundo(u, v);
        return [p.x, p.z];
    };

    const { x: RX, z: RZ, rInt, rExt } = rotondaCfg;
    // Radio del ÚNICO carril de la rotonda chica (~6.7 m)
    const R_CARRIL = (rInt + rExt) / 2;

    // ========================================================================
    // 1. CONSTRUCCIÓN DEL GRAFO VIAL DIRIGIDO (ROTONDA CHICA DE 1 SOLO CARRIL)
    // ========================================================================
    const edges = {};
    const addEdge = (id, pts, opts) => {
        const e = new LaneEdge(id, pts, opts);
        edges[id] = e;
        return e;
    };

    // --- A) LOS 6 ARCOS DEL ÚNICO CARRIL DE LA ROTONDA CHICA (Giro antihorario real) ---
    // Orden alrededor del anillo (ángulo decreciente):
    // CRE_OUT (254°) -> CRE_IN (216°) -> ML_OUT (200°) -> ML_IN (160°) -> CRW_OUT (74°) -> CRW_IN (36°) -> CRE_OUT (254°)
    addEdge('ring_creOut_creIn', crearArcoRotonda(RX, RZ, R_CARRIL, 254.0, 216.0, 6),  { raw: true, isRing: true, speedLimit: 5.8 });
    addEdge('ring_creIn_mlOut',  crearArcoRotonda(RX, RZ, R_CARRIL, 216.0, 200.0, 4),  { raw: true, isRing: true, speedLimit: 5.8 });
    addEdge('ring_mlOut_mlIn',   crearArcoRotonda(RX, RZ, R_CARRIL, 200.0, 160.0, 6),  { raw: true, isRing: true, speedLimit: 5.8 });
    addEdge('ring_mlIn_crwOut',  crearArcoRotonda(RX, RZ, R_CARRIL, 160.0,  74.0, 10), { raw: true, isRing: true, speedLimit: 6.0 });
    addEdge('ring_crwOut_crwIn', crearArcoRotonda(RX, RZ, R_CARRIL,  74.0,  36.0, 6),  { raw: true, isRing: true, speedLimit: 5.8 });
    addEdge('ring_crwIn_creOut', crearArcoRotonda(RX, RZ, R_CARRIL,  36.0, -106.0, 14),{ raw: true, isRing: true, speedLimit: 6.0 });

    const pNode = (deg) => {
        const a = (deg * Math.PI) / 180;
        return [RX + Math.cos(a) * R_CARRIL, RZ + Math.sin(a) * R_CARRIL];
    };

    // --- B) AV. CRUZ ROJA OESTE (Lado Av. Vélez Sársfield - UN SOLO carril por sentido) ---
    // Calzada angosta (v = 4285 a 4435) con cordón chico central en v = 4360.
    // Mano hacia Rotonda: único carril v = 4398
    addEdge('crw_in', [
        uv(-3220, 4398),
        uv(-2680, 4398),
        uv(-2320, 4398),
        pNode(36.0)
    ], { speedLimit: 11.5, yieldRingEdge: 'ring_crwOut_crwIn', turnSignal: 1 });

    // Mano desde Rotonda hacia Oeste: único carril v = 4322
    addEdge('crw_out', [
        pNode(74.0),
        uv(-2320, 4322),
        uv(-2800, 4322),
        uv(-3240, 4322)
    ], { speedLimit: 12.2, turnSignal: 1 });

    // --- C) AV. CRUZ ROJA ESTE (Frente a UTN / Garita Cruz Roja - 2 carriles chicos por mano) ---
    // Mano hacia Rotonda: carril derecho v=4270 (ingreso UTN CR-2 + pasante) y carril izquierdo v=4330 (pasante)
    addEdge('cre_west_1', [
        uv(4480, 4270),
        uv(3650, 4270),
        uv(3060, 4270)
    ], { speedLimit: 12.0, queueKey: 'CR_IN' });

    addEdge('cre_west_2', [
        uv(3060, 4270),
        uv(2800, 4270),
        uv(2560, 4270)
    ], { speedLimit: 11.5, smooth: 0 });

    // Tramo final del carril derecho hasta la rotonda: lo comparten los pasantes y quienes salen por CR-1
    // (antes CR-1 tenía una arista propia superpuesta a este carril y los autos se pisaban).
    addEdge('cre_west_3', [
        uv(2560, 4270),
        uv(1200, 4270),
        uv(-600, 4270),
        uv(-1910, 4270),
        pNode(216.0)
    ], { speedLimit: 11.5, yieldRingEdge: 'ring_creOut_creIn' });

    addEdge('cre_west_1_L2', [
        uv(4480, 4330),
        uv(3650, 4330),
        uv(3060, 4330)
    ], { speedLimit: 12.4 });

    addEdge('cre_west_2_L2', [
        uv(3060, 4330),
        uv(2620, 4330),
        uv(1200, 4330),
        uv(-600, 4330),
        uv(-1910, 4330),
        pNode(216.0)
    ], { speedLimit: 11.8, yieldRingEdge: 'ring_creOut_creIn' });

    // Mano Rotonda -> Este: 2 carriles chicos pasantes (izquierdo v=4390 y derecho v=4450; cordón central impide giro izq a CR-2)
    addEdge('cre_east_1', [
        pNode(254.0),
        uv(-1910, 4450),
        uv(-400, 4450),
        uv(1400, 4450),
        uv(2775, 4450)
    ], { speedLimit: 12.2 });

    addEdge('cre_east_1_L2', [
        pNode(254.0),
        uv(-1910, 4390),
        uv(-400, 4390),
        uv(1400, 4390),
        uv(2775, 4390)
    ], { speedLimit: 12.4 });

    addEdge('cre_east_2', [
        uv(2775, 4450),
        uv(3600, 4450),
        uv(4500, 4450)
    ], { speedLimit: 12.8 });

    addEdge('cre_east_2_L2', [
        uv(2775, 4390),
        uv(3600, 4390),
        uv(4500, 4390)
    ], { speedLimit: 13.0 });

    // --- D) CALLE MAESTRO MARCELO LÓPEZ (Entre x=-114 y Rotonda x=184 - 2 carriles chicos por mano) ---
    // Mano Rotonda -> Norte: carril derecho z=17.65 (ingreso UTN + pasante) y carril izquierdo z=20.15 (pasante)
    addEdge('ml_north_from_rot', [
        pNode(200.0),
        [179.0, zML(17.8, 179.0)],
        [156.0, zML(17.65, 156.0)],
        [134.0, zML(17.65, 134.0)],
        [118.5, zML(17.65, 118.5)]
    ], { speedLimit: 9.2, queueKey: 'ML_STREET_IN' });

    addEdge('ml_north_to_end', [
        [118.5, zML(17.65, 118.5)],
        [96.0, zML(17.65, 96.0)],
        [84.0, zML(17.65, 84.0)]
    ], { speedLimit: 11.8, smooth: 0 });

    // Tramo Norte compartido con la salida de Garita ML-2 (carril derecho)
    addEdge('ml_north_west', [
        [84.0, zML(17.65, 84.0)],
        [30.0, zML(17.65, 30.0)],
        [-50.0, zML(17.65, -50.0)],
        [-114.0, zML(17.65, -114.0)]
    ], { speedLimit: 11.8, smooth: 0 });

    addEdge('ml_north_from_rot_L2', [
        pNode(200.0),
        [179.0, zML(20.15, 179.0)],
        [156.0, zML(20.15, 156.0)],
        [134.0, zML(20.15, 134.0)],
        [118.5, zML(20.15, 118.5)]
    ], { speedLimit: 9.6 });

    addEdge('ml_north_to_end_L2', [
        [118.5, zML(20.15, 118.5)],
        [96.0, zML(20.15, 96.0)],
        [84.0, zML(20.15, 84.0)]
    ], { speedLimit: 12.2, smooth: 0 });

    // Tramo Norte compartido con la salida de Garita ML-1 (carril izquierdo)
    addEdge('ml_north_west_L2', [
        [84.0, zML(20.15, 84.0)],
        [30.0, zML(20.15, 30.0)],
        [-50.0, zML(20.15, -50.0)],
        [-114.0, zML(20.15, -114.0)]
    ], { speedLimit: 12.2, smooth: 0 });

    // Mano Norte -> Rotonda: carril derecho z=25.15 (pasante) y carril izquierdo z=22.65 (giro UTN + pasante)
    addEdge('ml_south_1', [
        [-114.0, zML(25.15, -114.0)],
        [-30.0, zML(25.15, -30.0)],
        [55.0, zML(25.15, 55.0)],
        [104.0, zML(25.15, 104.0)]
    ], { speedLimit: 11.5 });

    addEdge('ml_south_2', [
        [104.0, zML(25.15, 104.0)],
        [120.0, zML(25.15, 120.0)],
        [156.0, zML(25.15, 156.0)],
        [179.0, zML(25.0, 179.0)],
        pNode(160.0)
    ], { speedLimit: 10.2, yieldRingEdge: 'ring_mlOut_mlIn' });

    addEdge('ml_south_1_L2', [
        [-114.0, zML(22.65, -114.0)],
        [-30.0, zML(22.65, -30.0)],
        [55.0, zML(22.65, 55.0)],
        [104.0, zML(22.65, 104.0)]
    ], { speedLimit: 11.8 });

    addEdge('ml_south_2_L2', [
        [104.0, zML(22.65, 104.0)],
        [120.0, zML(22.65, 120.0)],
        [156.0, zML(22.65, 156.0)],
        [179.0, zML(22.65, 179.0)],
        pNode(160.0)
    ], { speedLimit: 10.5, yieldRingEdge: 'ring_mlOut_mlIn' });

    // --- E) GARITA MAESTRO LÓPEZ (ML-1 y ML-2 Reversibles, respetando cordón chico central en z=21.40) ---
    // Solo se ingresa viniendo desde la Rotonda (mano z < 21.40); prohibido cruzar el cordón desde la mano opuesta.
    addEdge('ml1_in_from_rot', [
        [118.5, zML(17.65, 118.5)],
        [113.2, 13.0],
        uv(-698, 3185),
        uv(-528, 3185),
        uv(-398, 3185), // Loop ML-1 IN
        uv(-128, 3185),
        uv(-62, 3182)  // boca de la calle interior (oeste de la media luna)
    ], { speedLimit: 6.8, gateId: 'ML-1', loopPt: uv(-398, 3185), turnSignal: 1, queueKey: 'ML1_IN' });

    // Entrada por ML-2 (2ª Entrada paralela habilitada únicamente en Modo 3-1 Pico 08:00!)
    addEdge('ml2_in_from_rot', [
        [118.5, zML(20.15, 118.5)],
        [109.5, 14.5],
        uv(-678, 3080),
        uv(-518, 3080),
        uv(-398, 3080), // Loop ML-2 IN
        uv(-128, 3080),
        uv(-40, 3082)   // pasada la isla de la garita: sigue por la calle exterior de la media luna
    ], { speedLimit: 6.8, gateId: 'ML-2', loopPt: uv(-398, 3080), turnSignal: 1, queueKey: 'ML2_IN' });

    // Cubierto de autos (al oeste de Servicios Generales): en el plano queda ANTES de la barrera de Maestro López.
    // Desde la plaza de acceso se dobla directo, por la calle al oeste de la isla ovalada, sin pasar por la garita
    // (antes pasaban la barrera y volvían en contramano cruzando la isla). Nace en el mismo punto que ml1_in_from_rot.
    addEdge('ml_a_cubierto', [
        [118.5, zML(17.65, 118.5)],
        [113.2, 13.0],
        uv(-798, 3206),
        uv(-762, 3238),
        uv(-755, 3266),
        uv(-788, 3442),
        uv(-794, 3502),
        uv(-793, 3546),
        uv(-784, 3566)   // termina antes del pasillo: el camino propio de cada plaza hace la maniobra
    ], { speedLimit: 6.5 });

    // Distribución interna post-barrera Maestro López hacia la Playa Frontal

    // Calle interior entre Servicios Generales y la isla en media luna (mano de bajada, eje medido sobre la
    // silueta del plano) -> mano sur de la calle al este -> calle de hormigón -> pasillo de la Playa Frontal
    addEdge('ml_inside_to_frontal', [
        uv(-62, 3182),
        uv(2, 3216),
        uv(36, 3250),
        uv(60, 3286),
        uv(70, 3310),
        uv(80, 3350),
        uv(85, 3438),
        uv(105, 3500),
        uv(140, 3555),
        uv(200, 3575),
        uv(400, 3575)
    ], { speedLimit: 7.4 });

    // ML-2 (solo entra en modo 3-1, cuando nadie sale por Maestro López): baja por la calle exterior de la media luna
    // (la isla de la garita llega hasta 1,3 m de la punta de la media luna: no hay paso a la calle interior).
    addEdge('ml2_inside_to_frontal', [
        uv(-40, 3082),
        uv(10, 3091),
        uv(54, 3105),
        uv(86, 3124),
        uv(108, 3146),
        uv(164, 3234),
        uv(167, 3310),
        uv(184, 3366),
        uv(191, 3450),
        uv(196, 3466),
        uv(218, 3494),
        uv(250, 3530),
        uv(300, 3565),
        uv(400, 3575)
    ], { speedLimit: 7.0 });

    // Tramo común de ambas entradas de Maestro López (convergen en uv(400, 3575))
    addEdge('ml_frontal_tail', [
        uv(400, 3575),
        uv(911, 3575)    // entrada a los pasillos de la Playa Frontal
    ], { speedLimit: 7.4 });

    // Salida del Cubierto de autos (sin barrera): sube por el este de la isla ovalada y se suma a la salida de ML-2
    addEdge('cubierto_a_ml', [
        uv(-574, 3470),
        uv(-588, 3390),
        uv(-612, 3300),
        uv(-650, 3235),
        uv(-675, 3160),
        uv(-705, 3110),
        uv(-770, 3066),
        uv(-850, 3036),
        [106.5, 11.8]
    ], { speedLimit: 5.5 });

    // Egresos desde el interior del Campus hacia Maestro López (carriles internos propios sin cruce frontal)
    // ML-2 sale por la mano norte de la calle al este y sube por la calle exterior de la media luna
    // (antes pasaba por encima de la isla).
    addEdge('ml2_out_approach', [
        uv(1250, 3512),
        uv(450, 3512),
        uv(278, 3512),
        uv(242, 3510),
        uv(218, 3494),
        uv(196, 3466),
        uv(191, 3450),
        uv(184, 3366),
        uv(167, 3310),
        uv(164, 3234),
        uv(108, 3146),
        uv(86, 3124),
        uv(54, 3105),
        uv(10, 3091),
        uv(-38, 3080), // Loop ML-2 OUT
        uv(-398, 3080),
        uv(-688, 3080),
        [106.5, 11.8]
    ], { speedLimit: 7.0, gateId: 'ML-2', loopPt: uv(-38, 3080), queueKey: 'ML2_OUT' });

    // ML-1 solo sale en modo 1-3 (sin ingresos por Maestro López): usa la calle interior de la media luna en subida.
    addEdge('ml1_out_approach', [
        uv(1250, 3560),
        uv(450, 3560),
        uv(140, 3555),
        uv(105, 3500),
        uv(85, 3438),
        uv(80, 3350),
        uv(70, 3310),
        uv(60, 3286),
        uv(36, 3250),
        uv(2, 3216),
        uv(-38, 3185), // Loop ML-1 OUT
        uv(-398, 3185),
        uv(-703, 3185),
        [110.5, 11.8]
    ], { speedLimit: 7.0, gateId: 'ML-1', loopPt: uv(-38, 3185), queueKey: 'ML1_OUT' });

    // Salida de Garita Maestro López: el cordón chico central (z=21.40) impide doblar hacia la Rotonda;
    // TODOS los vehículos doblan únicamente a la derecha (sentido Norte, hacia x=-114) usando los 2 carriles chicos.
    // Ambas salidas terminan en x = 84 y se incorporan a los tramos ml_north_west / ml_north_west_L2
    // (antes seguían como aristas propias superpuestas a los carriles de la calle hasta x = -114).
    addEdge('ml2_exit_to_north', [
        [106.5, 11.8],
        [101.0, zML(17.4, 101.0)],
        [92.0, zML(17.65, 92.0)],
        [84.0, zML(17.65, 84.0)]
    ], { speedLimit: 8.0, turnSignal: 1 });

    addEdge('ml1_exit_to_north', [
        [110.5, 11.8],
        [104.5, zML(19.8, 104.5)],
        [92.0, zML(20.15, 92.0)],
        [84.0, zML(20.15, 84.0)]
    ], { speedLimit: 8.0, turnSignal: 1 });

    // --- F) GARITA AV. CRUZ ROJA (CR-2 entrada derecha y CR-1 salida derecha hacia Rotonda, respetando cordón central) ---
    addEdge('cr2_in_from_east', [
        uv(3060, 4270),
        uv(2920, 4240),
        uv(2895, 4200),
        uv(2895, 4115), // Loop CR-2 IN (frente a C3 y barrera v=4025)
        uv(2895, 3835),
        uv(2895, 3560)
    ], { speedLimit: 6.6, gateId: 'CR-2', loopPt: uv(2895, 4115), turnSignal: 1, queueKey: 'CR_IN' });

    // Ramas internas post-barrera Cruz Roja (manos separadas: ingreso por v=3475, egreso por v=3605)
    // Termina en un pasillo de la Playa Frontal (antes sobre una isla de árboles); la mano por la calle de hormigón
    // va a v = 3502 para no rozar las plazas en espiga del lado del Auditorio
    addEdge('cr_inside_to_frontal', [
        uv(2895, 3560),
        uv(2680, 3502),
        uv(1836, 3502)   // desde acá cada auto sigue por los pasillos hasta su plaza (caminos_plazas.json)
    ], { speedLimit: 7.2 });

    // Pasillo inferior de la Playa Este (el que se alcanza desde la Garita Cruz Roja); antes cruzaba el Edificio Soro
    addEdge('cr_inside_to_este', [
        uv(2940, 3560),
        uv(3080, 3566),
        uv(3155, 3614),
        uv(3277, 3629)   // entrada a los pasillos de la Playa Este
    ], { speedLimit: 7.8 });

    // Playa Norte desde Garita Cruz Roja (04/12): calle de hormigón -> franja Soro-Comedor -> pasillo
    // de la Playa Este -> calle superior -> calle al norte de Maders. Carriles a ±1,1 m del eje.
    // Primer tramo (hasta la calle superior de la Playa Este): es también la llegada a los pasillos altos de la Playa Este
    addEdge('cr_inside_to_este_alta', [
        uv(2940, 3560),
        uv(2827, 3450),
        uv(2802, 3407),
        uv(2790, 3325),
        uv(2797, 3137),
        uv(2790, 2953),
        uv(2796, 2930),
        uv(2828, 2896),
        uv(2866, 2882),
        uv(2975, 2865),
        uv(3038, 2881),
        uv(3115, 2886),
        uv(3542, 2886)
    ], { speedLimit: 7.0 });

    addEdge('cr_inside_to_norte', [
        uv(3542, 2886),
        uv(3749, 2852),
        uv(3779, 2841),
        uv(3802, 2822),
        uv(3887, 2706),
        uv(4043, 2664),
        uv(4066, 2646),
        uv(4112, 2580),
        uv(4124, 2526),
        uv(4126, 2064),
        uv(4136, 1979),
        uv(4126, 1895),
        uv(4126, 1676),
        uv(4061, 1307),
        uv(4045, 1279),
        uv(4026, 1261),
        uv(3971, 1223),
        uv(3932, 1210),
        uv(3453, 1208),
        uv(3274, 1231),
        uv(3251, 1222),
        uv(3169, 1170),
        uv(3025, 1132),
        uv(2957, 1107),
        uv(2809, 1004),
        uv(2783, 938),
        uv(2746, 881),
        uv(2719, 788),
        uv(2701, 765)    // entrada a los pasillos de la Playa Norte
    ], { speedLimit: 7.0 });

    // Vuelta desde la Playa Norte por el mismo camino, mano contraria, hasta la barrera CR-1.
    addEdge('cr1_out_from_norte', [
        uv(2669, 799),   // salida de los pasillos de la Playa Norte
        uv(2682, 818),
        uv(2704, 901),
        uv(2741, 959),
        uv(2773, 1033),
        uv(2936, 1148),
        uv(3011, 1176),
        uv(3150, 1212),
        uv(3228, 1263),
        uv(3267, 1277),
        uv(3312, 1276),
        uv(3455, 1254),
        uv(3915, 1254),
        uv(3956, 1269),
        uv(4004, 1303),
        uv(4017, 1322),
        uv(4080, 1678),
        uv(4080, 1897),
        uv(4090, 1981),
        uv(4080, 2062),
        uv(4080, 2436),
        uv(4077, 2535),
        uv(4070, 2559),
        uv(4021, 2624),
        uv(3900, 2650),
        uv(3858, 2669),
        uv(3767, 2791),
        uv(3737, 2807),
        uv(3565, 2838),
        uv(3487, 2842)
    ], { speedLimit: 7.0 });

    // Tramo final de la vuelta (también lo usan quienes salen de los pasillos altos de la Playa Este)
    addEdge('cr1_out_norte_tail', [
        uv(3487, 2842),
        uv(3105, 2840),
        uv(2961, 2819),
        uv(2842, 2840),
        uv(2799, 2859),
        uv(2768, 2898),
        uv(2747, 2937),
        uv(2752, 3138),
        uv(2748, 3313),
        uv(2753, 3386),
        uv(2771, 3446),
        uv(2786, 3474),
        uv(2775, 3540)
    ], { speedLimit: 7.0 });

    // Salida de los pasillos bajos de la Playa Este (mano norte de la calle de la garita)
    addEdge('cr1_out_from_este', [
        uv(3300, 3530),
        uv(3150, 3520),
        uv(3060, 3510),
        uv(2950, 3510),
        uv(2850, 3515),
        uv(2775, 3540)
    ], { speedLimit: 7.0, queueKey: 'CR_OUT' });

    addEdge('cr1_out_from_frontal', [
        uv(1450, 3605),
        uv(2350, 3605),
        uv(2775, 3540)
    ], { speedLimit: 7.2, queueKey: 'CR_OUT' });

    addEdge('cr1_out_gate', [
        uv(2775, 3540),
        uv(2775, 3745), // Loop CR-1 OUT (frente a C2 y barrera v=3835)
        uv(2775, 4025),
        uv(2775, 4155)  // Detrás de la vereda frentista antes de incorporarse a Av. Cruz Roja
    ], { speedLimit: 6.6, gateId: 'CR-1', loopPt: uv(2775, 3745), queueKey: 'CR_OUT' });

    // Salida CR-1: giro a derecha que se incorpora al carril derecho de Av. Cruz Roja (cre_west_3) en u = 2560
    addEdge('cr1_exit_to_rot', [
        uv(2775, 4155),
        uv(2755, 4235),
        uv(2690, 4268),
        uv(2560, 4270)
    ], { speedLimit: 8.0, turnSignal: 1 });

    // --- G) CONVERGENCIAS Y BIFURCACIONES ENTRE CARRILES PARALELOS ---
    // Aristas (fuera del anillo) que terminan en el mismo punto convergen (p. ej. 2 carriles chicos que entran a la
    // rotonda de 1 solo carril, o la salida de CR-1 que se suma al carril derecho). Las que nacen en el mismo punto
    // se bifurcan (salida de la rotonda hacia 2 carriles, giro a una garita). Los autos de aristas hermanas no se
    // ven por el seguimiento de carril, así que se ordenan "en cremallera" con un líder virtual (ver stepFisicaGTA).
    {
        const lista = Object.values(edges).filter(e => !e.isRing);
        const mismoPunto = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.6;
        for (let i = 0; i < lista.length; i++) {
            for (let j = i + 1; j < lista.length; j++) {
                const a = lista[i], b = lista[j];
                if (mismoPunto(a.pts[a.pts.length - 1], b.pts[b.pts.length - 1])) {
                    a.mergeSiblings.push(b);
                    b.mergeSiblings.push(a);
                }
                if (mismoPunto(a.pts[0], b.pts[0])) {
                    a.divergeSiblings.push(b);
                    b.divergeSiblings.push(a);
                }
            }
        }
    }

    // ========================================================================
    // 2. GEOMETRÍA Y MATERIALES COMPARTIDOS DE VEHÍCULOS 3D (4 CARROCERÍAS GTA)
    // ========================================================================
    const geos = {
        sedanBody: new THREE.BoxGeometry(1.86, 0.68, 4.25),
        sedanCab:  new THREE.BoxGeometry(1.58, 0.54, 2.05),
        suvBody:   new THREE.BoxGeometry(1.94, 0.82, 4.42),
        suvCab:    new THREE.BoxGeometry(1.72, 0.62, 2.65),
        hatchBody: new THREE.BoxGeometry(1.78, 0.68, 3.75),
        hatchCab:  new THREE.BoxGeometry(1.54, 0.56, 2.10),
        pickupBody:new THREE.BoxGeometry(1.92, 0.76, 4.60),
        pickupCab: new THREE.BoxGeometry(1.68, 0.60, 1.75),
        wheel:     new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12),
        light:     new THREE.BoxGeometry(0.34, 0.14, 0.08),
        blinker:   new THREE.BoxGeometry(0.18, 0.12, 0.10),
        halo:      new THREE.RingGeometry(2.25, 2.75, 20)
    };
    geos.wheel.rotateZ(Math.PI / 2);
    geos.halo.rotateX(-Math.PI / 2);

    const matGlass = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18, metalness: 0.68 });
    const matWheel = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const matHeadlight = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const matBrakeOff = new THREE.MeshBasicMaterial({ color: 0x450a0a });
    const matBrakeOn  = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
    const matBlinkOff = new THREE.MeshBasicMaterial({ color: 0x451a03 });
    const matBlinkOn  = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    function randomPlate() {
        const L = () => 'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.floor(Math.random() * 23)];
        const D = () => Math.floor(Math.random() * 10);
        return `${L()}${L()} ${D()}${D()}${D()} ${L()}${L()}`;
    }

    function construirMallaAutoGTA(agent) {
        const g = new THREE.Group();
        const estilo = agent.estilo;
        const bGeo = geos[`${estilo}Body`];
        const cGeo = geos[`${estilo}Cab`];
        const halfL = estilo === 'hatch' ? 1.87 : (estilo === 'pickup' ? 2.30 : 2.14);

        const bodyMat = new THREE.MeshStandardMaterial({
            color: agent.bodyColor,
            roughness: 0.34,
            metalness: 0.38
        });
        const body = new THREE.Mesh(bGeo, bodyMat);
        body.position.y = 0.50;
        body.castShadow = true;
        body.receiveShadow = true;

        const cab = new THREE.Mesh(cGeo, matGlass);
        cab.position.set(0, estilo === 'suv' ? 1.12 : 1.02, estilo === 'pickup' ? 0.35 : -0.15);
        g.add(body, cab);

        // 4 Ruedas
        const wheelPos = [
            [-0.92, 0.32,  halfL * 0.62],
            [ 0.92, 0.32,  halfL * 0.62],
            [-0.92, 0.32, -halfL * 0.62],
            [ 0.92, 0.32, -halfL * 0.62]
        ];
        for (const [wx, wy, wz] of wheelPos) {
            const w = new THREE.Mesh(geos.wheel, matWheel);
            w.position.set(wx, wy, wz);
            g.add(w);
        }

        // Faros delanteros (+Z local es el frente porque rotation.y = atan2(dx, dz))
        const hlL = new THREE.Mesh(geos.light, matHeadlight);
        const hlR = new THREE.Mesh(geos.light, matHeadlight);
        hlL.position.set(-0.62, 0.54, halfL + 0.02);
        hlR.position.set( 0.62, 0.54, halfL + 0.02);
        g.add(hlL, hlR);

        // Luces de freno traseras (-Z local es la cola)
        const brL = new THREE.Mesh(geos.light, matBrakeOff);
        const brR = new THREE.Mesh(geos.light, matBrakeOff);
        brL.position.set(-0.62, 0.58, -halfL - 0.02);
        brR.position.set( 0.62, 0.58, -halfL - 0.02);
        g.add(brL, brR);

        // Guiños laterales/traseros
        const blL = new THREE.Mesh(geos.blinker, matBlinkOff);
        const blR = new THREE.Mesh(geos.blinker, matBlinkOff);
        blL.position.set(-0.84, 0.54, halfL - 0.08);
        blR.position.set( 0.84, 0.54, halfL - 0.08);
        g.add(blL, blR);

        // Si es un vehículo con trámite UTN (ingreso o egreso), lleva halo de perfil Solutia + patente
        let haloMesh = null;
        if (agent.esUTN) {
            haloMesh = new THREE.Mesh(
                geos.halo,
                new THREE.MeshBasicMaterial({
                    color: agent.profileHex,
                    transparent: true,
                    opacity: 0.78,
                    side: THREE.DoubleSide
                })
            );
            haloMesh.position.y = 0.09;
            g.add(haloMesh);

            const c = document.createElement('canvas');
            c.width = 256;
            c.height = 72;
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.roundRect(6, 6, 244, 60, 12);
            ctx.fill();
            ctx.lineWidth = 6;
            ctx.strokeStyle = agent.profileCss;
            ctx.stroke();
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 30px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(agent.plate, 128, 38);

            const tex = new THREE.CanvasTexture(c);
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
            sp.position.set(0, 2.35, 0);
            sp.scale.set(4.3, 1.2, 1);
            sp.renderOrder = 25;
            g.add(sp);
        }

        g.userData.agent = agent;
        grupoAutosGTA.add(g);
        return { group: g, brL, brR, blL, blR, haloMesh };
    }

    // ========================================================================
    // 2-bis. PLAYAS DE ESTACIONAMIENTO: ESTADO DE CADA PLAZA, FLOTA ESTACIONADA Y MANIOBRAS
    // ========================================================================
    // Cada auto que entra reserva una plaza libre, recorre los pasillos hasta ella (caminos_plazas.json),
    // entra de frente y queda estacionado. Cada auto que sale parte de una plaza ocupada: sale marcha atrás,
    // endereza y va por los pasillos hasta la ruta de egreso. Las plazas sin camino calculado (y las de motos)
    // se mantienen con su ocupación inicial.
    const rndPlayas = mulberry32(20261204);
    const estadoPlaza = new Map();          // id -> estado de la plaza
    const plazasPorAnclaIn = {};            // ancla de llegada -> [{ st, l }] (de menor a mayor recorrido)
    const plazasPorAnclaOut = {};           // ancla de egreso  -> [{ st, l }]
    const plazasAuto = [];
    const plazasMoto = [];
    let ocupacionSucia = true;

    for (const p of plazas) {
        const cam = caminos[p.id];
        const dinamica = p.tipo_vehiculo === 'auto' && !!cam &&
            Object.keys(cam.in || {}).length > 0 && Object.keys(cam.out || {}).length > 0;
        const st = {
            id: p.id,
            p,
            sector: p.sector,
            esMoto: p.tipo_vehiculo === 'moto',
            dinamica,
            cam: dinamica ? cam : null,
            // Rumbo estacionado: el del camino (de frente, trompa hacia adentro) o el eje largo de la plaza
            h: dinamica ? cam.h : Math.atan2(Math.cos(p.rot), -Math.sin(p.rot)),
            cx: dinamica ? cam.c[0] : p.x,
            cz: dinamica ? cam.c[1] : p.z,
            estado: 'libre',                // libre | reservada | ocupada | saliendo
            agent: null,
            salidaPendiente: false,
            color: 0xffffff,
            estilo: 'sedan',
            slot: -1
        };
        if (st.esMoto) {
            st.slot = plazasMoto.length;
            plazasMoto.push(st);
        } else {
            st.slot = plazasAuto.length;
            plazasAuto.push(st);
        }
        estadoPlaza.set(p.id, st);
        if (dinamica) {
            for (const [anc, v] of Object.entries(cam.in)) (plazasPorAnclaIn[anc] ||= []).push({ st, l: v.l });
            for (const [anc, v] of Object.entries(cam.out)) (plazasPorAnclaOut[anc] ||= []).push({ st, l: v.l });
        }
    }
    for (const lista of Object.values(plazasPorAnclaIn)) lista.sort((a, b) => a.l - b.l);

    // --- Flota estacionada: mismas carrocerías que los autos en movimiento (InstancedMesh, colores reales) ---
    const grupoFlota = new THREE.Group();
    grupoFlota.name = 'flota_estacionada';
    scene.add(grupoFlota);
    const nAutos = Math.max(1, plazasAuto.length);
    const matFlota = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.34, metalness: 0.38 });
    const instCuerpo = {}, instCabina = {};
    for (const est of ESTILOS_AUTO) {
        instCuerpo[est] = new THREE.InstancedMesh(geos[`${est}Body`], matFlota, nAutos);
        instCuerpo[est].castShadow = true;
        instCuerpo[est].receiveShadow = true;
        instCabina[est] = new THREE.InstancedMesh(geos[`${est}Cab`], matGlass, nAutos);
        instCabina[est].castShadow = true;
        grupoFlota.add(instCuerpo[est], instCabina[est]);
    }
    const instRuedas = new THREE.InstancedMesh(geos.wheel, matWheel, nAutos * 4);
    grupoFlota.add(instRuedas);

    const geoMoto = new THREE.BoxGeometry(1.95, 0.62, 0.62);
    const geoMotoAsiento = new THREE.BoxGeometry(0.85, 0.22, 0.42);
    const matMoto = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.5 });
    const matAsiento = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
    const nMotos = Math.max(1, plazasMoto.length);
    const instMoto = new THREE.InstancedMesh(geoMoto, matMoto, nMotos);
    const instMotoAsiento = new THREE.InstancedMesh(geoMotoAsiento, matAsiento, nMotos);
    instMoto.castShadow = true;
    grupoFlota.add(instMoto, instMotoAsiento);

    const _m4 = new THREE.Matrix4(), _m4b = new THREE.Matrix4(), _m4c = new THREE.Matrix4();
    const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _col = new THREE.Color();
    const _eje = new THREE.Vector3(0, 1, 0);
    const M_OCULTA = new THREE.Matrix4().compose(new THREE.Vector3(0, -200, 0), new THREE.Quaternion(), new THREE.Vector3(0.0001, 0.0001, 0.0001));

    function dibujarPlaza(st) {
        const visible = st.estado === 'ocupada';
        if (st.esMoto) {
            if (visible) {
                _q.setFromAxisAngle(_eje, st.p.rot);
                _m4.compose(_v.set(st.cx, 0.42, st.cz), _q, _s.set(1, 1, 1));
                instMoto.setMatrixAt(st.slot, _m4);
                _m4.compose(_v.set(st.cx, 0.82, st.cz), _q, _s.set(1, 1, 1));
                instMotoAsiento.setMatrixAt(st.slot, _m4);
                instMoto.setColorAt(st.slot, _col.setHex(st.color));
            } else {
                instMoto.setMatrixAt(st.slot, M_OCULTA);
                instMotoAsiento.setMatrixAt(st.slot, M_OCULTA);
            }
            instMoto.instanceMatrix.needsUpdate = true;
            instMotoAsiento.instanceMatrix.needsUpdate = true;
            if (instMoto.instanceColor) instMoto.instanceColor.needsUpdate = true;
            return;
        }
        const i = st.slot;
        for (const est of ESTILOS_AUTO) {
            if (!visible || est !== st.estilo) {
                instCuerpo[est].setMatrixAt(i, M_OCULTA);
                instCabina[est].setMatrixAt(i, M_OCULTA);
            }
        }
        if (visible) {
            const est = st.estilo;
            const halfL = MEDIO_LARGO_ESTILO[est];
            // En plazas angostas (a 45°) el auto se angosta un poco para no pisar la línea de la vecina
            const escAncho = Math.min(1, (st.p.ancho * 0.93) / 1.86);
            _q.setFromAxisAngle(_eje, st.h);
            _m4.compose(_v.set(st.cx, 0, st.cz), _q, _s.set(escAncho, 1, 1));   // marco del auto
            _m4b.makeTranslation(0, 0.50, 0);
            instCuerpo[est].setMatrixAt(i, _m4c.multiplyMatrices(_m4, _m4b));
            instCuerpo[est].setColorAt(i, _col.setHex(st.color));
            _m4b.makeTranslation(0, est === 'suv' ? 1.12 : 1.02, est === 'pickup' ? 0.35 : -0.15);
            instCabina[est].setMatrixAt(i, _m4c.multiplyMatrices(_m4, _m4b));
            const ruedas = [[-0.92, halfL * 0.62], [0.92, halfL * 0.62], [-0.92, -halfL * 0.62], [0.92, -halfL * 0.62]];
            ruedas.forEach(([wx, wz], k) => {
                _m4b.makeTranslation(wx, 0.32, wz);
                instRuedas.setMatrixAt(i * 4 + k, _m4c.multiplyMatrices(_m4, _m4b));
            });
        } else {
            for (let k = 0; k < 4; k++) instRuedas.setMatrixAt(i * 4 + k, M_OCULTA);
        }
        for (const est of ESTILOS_AUTO) {
            instCuerpo[est].instanceMatrix.needsUpdate = true;
            instCabina[est].instanceMatrix.needsUpdate = true;
            if (instCuerpo[est].instanceColor) instCuerpo[est].instanceColor.needsUpdate = true;
        }
        instRuedas.instanceMatrix.needsUpdate = true;
    }

    function ponerAutoEnPlaza(st, color, estilo) {
        st.estado = 'ocupada';
        st.agent = null;
        st.salidaPendiente = false;
        st.color = color;
        st.estilo = estilo;
        dibujarPlaza(st);
        ocupacionSucia = true;
    }

    function vaciarPlaza(st) {
        st.estado = 'libre';
        st.agent = null;
        st.salidaPendiente = false;
        dibujarPlaza(st);
        ocupacionSucia = true;
    }

    function colorMoto() {
        const r = rndPlayas();
        return r < 0.35 ? 0x111827 : (r < 0.55 ? 0xb91c1c : (r < 0.7 ? 0x1d4ed8 : (r < 0.85 ? 0x9ca3af : 0xe5e7eb)));
    }

    // Ocupación inicial: 65 % de cada playa (≈ 442 de 680, como el simulador de referencia)
    {
        const porSector = {};
        for (const st of estadoPlaza.values()) (porSector[st.sector] ||= []).push(st);
        for (const lista of Object.values(porSector)) {
            for (const tipo of [false, true]) {
                const grupo = lista.filter(st => st.esMoto === tipo);
                for (let i = grupo.length - 1; i > 0; i--) {
                    const j = Math.floor(rndPlayas() * (i + 1));
                    [grupo[i], grupo[j]] = [grupo[j], grupo[i]];
                }
                const n = Math.round(grupo.length * 0.65);
                grupo.forEach((st, k) => {
                    if (k < n) {
                        if (st.esMoto) ponerAutoEnPlaza(st, colorMoto(), 'moto');
                        else ponerAutoEnPlaza(st, colorRealista(rndPlayas), ESTILOS_PESO[Math.floor(rndPlayas() * ESTILOS_PESO.length)]);
                    } else {
                        vaciarPlaza(st);
                    }
                });
            }
        }
    }

    function contarOcupacion() {
        let total = 0;
        const porSector = {};
        for (const st of estadoPlaza.values()) {
            const sec = (porSector[st.sector] ||= { ocupadas: 0, capacidad: 0 });
            sec.capacidad++;
            let cuenta = st.estado === 'ocupada' || st.estado === 'saliendo';
            if (st.estado === 'reservada' && st.agent?.dentro) cuenta = true;
            if (cuenta) sec.ocupadas++;
            if (st.estado === 'ocupada') total++;
        }
        for (const ag of agents) {
            if (ag.esIngreso && ag.plazaId && ag.dentro) total++;
            if (ag.esSaliente && !ag.fuera) total++;
        }
        return { total, porSector };
    }

    function estadoDePlazas() {
        const out = {};
        for (const [id, st] of estadoPlaza) out[id] = st.estado;
        return out;
    }

    function notificarOcupacionSiCambio() {
        if (!ocupacionSucia) return;
        ocupacionSucia = false;
        onOcupacion?.({ ...contarOcupacion(), estados: estadoDePlazas() });
    }

    // --- Aristas privadas de cada maniobra (pasillos de la playa): se registran y borran en vivo ---
    let nextPz = 1;
    const mismoPuntoPz = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.6;
    function crearAristaPlaya(pts, opts) {
        const id = `pz_${nextPz++}`;
        const e = new LaneEdge(id, pts, { raw: true, ...opts });
        e.esPlaza = true;
        edges[id] = e;
        const ini = e.pts[0], fin = e.pts[e.pts.length - 1];
        for (const o of Object.values(edges)) {
            if (o === e || o.isRing) continue;
            if (mismoPuntoPz(fin, o.pts[o.pts.length - 1])) { e.mergeSiblings.push(o); o.mergeSiblings.push(e); }
            if (mismoPuntoPz(ini, o.pts[0])) { e.divergeSiblings.push(o); o.divergeSiblings.push(e); }
        }
        return id;
    }
    function borrarAristaPlaya(id) {
        const e = edges[id];
        if (!e || !e.esPlaza) return;
        for (const o of e.mergeSiblings) o.mergeSiblings = o.mergeSiblings.filter(x => x !== e);
        for (const o of e.divergeSiblings) o.divergeSiblings = o.divergeSiblings.filter(x => x !== e);
        delete edges[id];
    }
    // Parte una polilínea en el punto a distancia sCorte del inicio
    function partirPolilinea(pts, sCorte) {
        let acum = 0;
        for (let i = 0; i < pts.length - 1; i++) {
            const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
            if (acum + d >= sCorte && d > 1e-6) {
                const t = (sCorte - acum) / d;
                const m = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
                return [[...pts.slice(0, i + 1), m], [m, ...pts.slice(i + 1)]];
            }
            acum += d;
        }
        return [pts, null];
    }
    function largoPolilinea(pts) {
        let L = 0;
        for (let i = 0; i < pts.length - 1; i++) L += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        return L;
    }

    const ANCLAS_IN = new Set(['ml_frontal_tail', 'cr_inside_to_frontal', 'cr_inside_to_este', 'cr_inside_to_este_alta', 'cr_inside_to_norte', 'ml_a_cubierto']);

    function hayPlazaLibre(anc) {
        return (plazasPorAnclaIn[anc] || []).some(x => x.st.estado === 'libre');
    }
    // Plaza libre para quien llega por el ancla: casi siempre una de las más cercanas (como un conductor real)
    function elegirPlazaLibre(anc) {
        const libres = (plazasPorAnclaIn[anc] || []).filter(x => x.st.estado === 'libre');
        if (libres.length === 0) return null;
        const k = Math.min(libres.length, Math.max(4, Math.ceil(libres.length * 0.22)));
        return libres[Math.floor(Math.random() * k)].st;
    }
    // Elige un ancla de llegada al azar según los pesos, solo entre las que tienen lugar
    function elegirAnclaIn(opciones) {
        const validas = opciones.filter(([anc]) => hayPlazaLibre(anc));
        if (validas.length === 0) return null;
        let r = Math.random() * validas.reduce((a, o) => a + o[1], 0);
        for (const [anc, w] of validas) if ((r -= w) <= 0) return anc;
        return validas[validas.length - 1][0];
    }

    // Arma las 2 aristas privadas de llegada (pasillo + maniobra lenta de entrada a la plaza)
    function aristasDeLlegada(st, anc) {
        const pts = st.cam.in[anc].p;
        const L = largoPolilinea(pts);
        const [a, b] = L > 11 ? partirPolilinea(pts, L - 7.5) : [null, pts];
        const ids = [];
        if (a && a.length >= 2) ids.push(crearAristaPlaya(a, { speedLimit: 4.2 }));
        ids.push(crearAristaPlaya(b, { speedLimit: 1.7 }));
        return ids;
    }

    // Continuación de la ruta desde cada ancla de egreso
    function rutaPostCR1() {
        const lMLN = edges.ml_north_from_rot_L2.cars.length <= edges.ml_north_from_rot.cars.length
            ? ['ml_north_from_rot_L2', 'ml_north_to_end_L2', 'ml_north_west_L2'] : ['ml_north_from_rot', 'ml_north_to_end', 'ml_north_west'];
        const lCRE1 = edges.cre_east_1_L2.cars.length <= edges.cre_east_1.cars.length ? ['cre_east_1_L2', 'cre_east_2_L2'] : ['cre_east_1', 'cre_east_2'];
        const r = Math.random();
        let postRot;
        if (r < 0.35) postRot = ['ring_creIn_mlOut', ...lMLN];
        else if (r < 0.70) postRot = ['ring_creIn_mlOut', 'ring_mlOut_mlIn', 'ring_mlIn_crwOut', 'crw_out'];
        else postRot = ['ring_creIn_mlOut', 'ring_mlOut_mlIn', 'ring_mlIn_crwOut', 'ring_crwOut_crwIn', 'ring_crwIn_creOut', ...lCRE1];
        return ['cr1_out_gate', 'cr1_exit_to_rot', 'cre_west_3', ...postRot];
    }
    function continuacionEgreso(anc) {
        switch (anc) {
            case 'ml1_out_approach': return ['ml1_out_approach', 'ml1_exit_to_north', 'ml_north_west_L2'];
            case 'ml2_out_approach': return ['ml2_out_approach', 'ml2_exit_to_north', 'ml_north_west'];
            case 'cubierto_a_ml': return ['cubierto_a_ml', 'ml2_exit_to_north', 'ml_north_west'];
            case 'cr1_out_from_frontal': return ['cr1_out_from_frontal', ...rutaPostCR1()];
            case 'cr1_out_from_este': return ['cr1_out_from_este', ...rutaPostCR1()];
            case 'cr1_out_from_este_alta': return ['cr1_out_norte_tail', ...rutaPostCR1()];
            case 'cr1_out_from_norte': return ['cr1_out_from_norte', 'cr1_out_norte_tail', ...rutaPostCR1()];
            default: return null;
        }
    }

    // --- Salidas: el auto espera en su plaza hasta que el pasillo esté despejado y recién ahí arranca marcha atrás ---
    const salidasPendientes = [];
    function anclasEgresoHabilitadas(tipoRuta) {
        const ori = getOrientacion();
        if (tipoRuta === 'UTN_OUT_ML' && ori !== '3-1') {
            if (ori === '1-3') {
                return edges.ml1_out_approach.cars.length <= edges.ml2_out_approach.cars.length
                    ? ['ml1_out_approach', 'ml2_out_approach'] : ['ml2_out_approach', 'ml1_out_approach'];
            }
            return ['ml2_out_approach'];
        }
        return ['cr1_out_from_frontal', 'cr1_out_from_este', 'cr1_out_from_este_alta', 'cr1_out_from_norte'];
    }
    function solicitarSalida(tipoRuta) {
        let anclas = anclasEgresoHabilitadas(tipoRuta);
        // Parte de quienes salen hacia Maestro López lo hacen desde el Cubierto (sin barrera)
        if (tipoRuta === 'UTN_OUT_ML' && Math.random() < 0.12) anclas = ['cubierto_a_ml'];
        const cand = [];
        for (const anc of anclas) {
            for (const x of plazasPorAnclaOut[anc] || []) {
                if (x.st.estado === 'ocupada' && !x.st.salidaPendiente) cand.push(x);
            }
        }
        if (cand.length === 0) return false;
        const st = cand[Math.floor(Math.random() * cand.length)].st;
        // De las salidas habilitadas para esa plaza, la de menor recorrido (en 1-3 se respeta el balanceo de carriles)
        let mejor = null;
        for (const anc of anclas) {
            const o = st.cam.out[anc];
            if (o && (!mejor || (tipoRuta !== 'UTN_OUT_ML' && o.l < mejor.l))) mejor = { anc, l: o.l };
        }
        st.salidaPendiente = true;
        salidasPendientes.push({ st, anc: mejor.anc, tipoRuta, t: 0 });
        return true;
    }

    function procesarSalidasPendientes(dt) {
        for (let i = salidasPendientes.length - 1; i >= 0; i--) {
            const sp = salidasPendientes[i];
            sp.t += dt;
            const { st } = sp;
            if (st.estado !== 'ocupada') { salidasPendientes.splice(i, 1); st.salidaPendiente = false; continue; }
            // El ancla elegida pudo quedar deshabilitada por un cambio de orientación
            if (!anclasEgresoHabilitadas(sp.tipoRuta).includes(sp.anc) && sp.anc !== 'cubierto_a_ml') {
                salidasPendientes.splice(i, 1);
                st.salidaPendiente = false;
                continue;
            }
            const out = st.cam.out[sp.anc];
            const R = out.r[out.r.length - 1];
            const radio = sp.t > 14 ? 3.4 : 7.0;
            let ocupado = false;
            for (const ag of agents) {
                if (Math.hypot(ag.wx - R[0], ag.wz - R[1]) < radio || Math.hypot(ag.wx - st.cx, ag.wz - st.cz) < Math.min(radio, 4.2)) {
                    ocupado = true;
                    break;
                }
            }
            if (ocupado) continue;
            const idRev = crearAristaPlaya(out.r, { speedLimit: 1.35 });
            edges[idRev].reversa = true;
            const idFwd = crearAristaPlaya(out.f, { speedLimit: 3.9 });
            const cont = continuacionEgreso(sp.anc);
            const ag = spawnAgent(sp.tipoRuta, {
                customRoute: [idRev, idFwd, ...cont],
                sOffset: 0.02,
                initialSpeed: 0,
                directPlace: true,
                heading: st.h,
                color: st.color,
                estilo: st.estilo,
                salidaDe: st
            });
            if (!ag) {
                borrarAristaPlaya(idRev);
                borrarAristaPlaya(idFwd);
                continue;
            }
            salidasPendientes.splice(i, 1);
            st.salidaPendiente = false;
            st.estado = 'saliendo';
            st.agent = ag;
            dibujarPlaza(st);
            ocupacionSucia = true;
        }
    }

    // Botones "Saturar / Liberar" de cada playa: llena o vacía plazas al instante hasta el porcentaje pedido
    function ajustarSector(sectorId, pct) {
        const lista = [...estadoPlaza.values()].filter(st => st.sector === sectorId);
        const meta = Math.round(lista.length * pct / 100);
        const ocupadas = lista.filter(st => st.estado !== 'libre');
        let n = ocupadas.length;
        const mezclar = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
        if (n < meta) {
            for (const st of mezclar(lista.filter(s => s.estado === 'libre'))) {
                if (n >= meta) break;
                ponerAutoEnPlaza(st, st.esMoto ? colorMoto() : colorRealista(), st.esMoto ? 'moto' : ESTILOS_PESO[Math.floor(Math.random() * ESTILOS_PESO.length)]);
                n++;
            }
        } else {
            for (const st of mezclar(ocupadas.filter(s => s.estado === 'ocupada' && !s.salidaPendiente))) {
                if (n <= meta) break;
                vaciarPlaza(st);
                n--;
            }
        }
        ocupacionSucia = true;
        notificarOcupacionSiCambio();
    }

    // ========================================================================
    // 3. RUTAS COMPLETAS DE AGENTES (NINGÚN AUTO GIRA INFINITO EN LA ROTONDA)
    // ========================================================================
    function elegirCarrilEntradaML() {
        if (getOrientacion() === '3-1') {
            // Balanceo inteligente en vivo al carril con menos cola (incluyendo aproximación en calle)
            const c1 = edges.ml1_in_from_rot.cars.length + edges.ml_north_from_rot.cars.length;
            const c2 = edges.ml2_in_from_rot.cars.length + edges.ml_north_from_rot_L2.cars.length;
            return c2 < c1 ? 'ML2' : 'ML1';
        }
        return 'ML1';
    }

    // Generadores de secuencias de aristas (respetan 100% el cordón chico central y la orientación 2-2 / 3-1 / 1-3)
    // Tramo que sigue a cada barrera de entrada de Maestro López (ML-1 calle interior, ML-2 calle exterior)
    function postML(inEdge) {
        return inEdge === 'ml2_in_from_rot' ? 'ml2_inside_to_frontal' : 'ml_inside_to_frontal';
    }

    function construirRuta(tipoRuta) {
        const ori = getOrientacion();
        // Av. Cruz Roja Oeste tiene un solo carril por sentido
        const lCRWIn  = 'crw_in';
        const lCRWOut = 'crw_out';
        const lCRE1   = edges.cre_east_1_L2.cars.length <= edges.cre_east_1.cars.length ? ['cre_east_1_L2', 'cre_east_2_L2'] : ['cre_east_1', 'cre_east_2'];
        const lCREW   = edges.cre_west_1_L2.cars.length <= edges.cre_west_1.cars.length ? ['cre_west_1_L2', 'cre_west_2_L2'] : ['cre_west_1', 'cre_west_2', 'cre_west_3'];
        const lMLN    = edges.ml_north_from_rot_L2.cars.length <= edges.ml_north_from_rot.cars.length ? ['ml_north_from_rot_L2', 'ml_north_to_end_L2', 'ml_north_west_L2'] : ['ml_north_from_rot', 'ml_north_to_end', 'ml_north_west'];
        const lMLS    = edges.ml_south_1_L2.cars.length <= edges.ml_south_1.cars.length ? ['ml_south_1_L2', 'ml_south_2_L2'] : ['ml_south_1', 'ml_south_2'];

        // En Modo 1-3 (ML-1 y ML-2 son AMBAS SALIDAS), prohibido ingresar por Maestro López -> entra por CR-2 (Entrada Única)
        if (ori === '1-3' && (
            tipoRuta === 'UTN_IN_DESDE_OESTE_A_ML' ||
            tipoRuta === 'UTN_IN_DESDE_CR_ESTE_A_ML' ||
            tipoRuta === 'UTN_IN_DESDE_NORTE_A_ML' ||
            tipoRuta === 'UTN_IN_DESDE_OESTE_ROT_A_CR2'
        )) {
            tipoRuta = 'UTN_IN_DESDE_ESTE_A_CR2';
        }
        // En Modo 3-1 (ML-1 y ML-2 son AMBAS ENTRADAS), prohibido salir por Maestro López -> sale por CR-1 (Salida Única)
        if (ori === '3-1' && tipoRuta === 'UTN_OUT_ML') {
            tipoRuta = 'UTN_OUT_CR1';
        }

        switch (tipoRuta) {
            // --- TRÁNSITO URBANO PASANTE (Cruza la rotonda y sale por otra arteria, usando los 2 carriles) ---
            case 'PASANTE_OESTE_A_ESTE':
                return [lCRWIn, 'ring_crwIn_creOut', ...lCRE1];
            case 'PASANTE_OESTE_A_NORTE':
                return [lCRWIn, 'ring_crwIn_creOut', 'ring_creOut_creIn', 'ring_creIn_mlOut', ...lMLN];
            case 'PASANTE_ESTE_A_OESTE':
                return [...lCREW, 'ring_creIn_mlOut', 'ring_mlOut_mlIn', 'ring_mlIn_crwOut', lCRWOut];
            case 'PASANTE_ESTE_A_NORTE':
                return [...lCREW, 'ring_creIn_mlOut', ...lMLN];
            case 'PASANTE_NORTE_A_OESTE':
                return [...lMLS, 'ring_mlIn_crwOut', lCRWOut];
            case 'PASANTE_NORTE_A_ESTE':
                return [...lMLS, 'ring_mlIn_crwOut', 'ring_crwOut_crwIn', 'ring_crwIn_creOut', ...lCRE1];

            // --- INGRESOS A LA UTN POR MAESTRO LÓPEZ (Siempre desde la Rotonda por el cordón central) ---
            case 'UTN_IN_DESDE_OESTE_A_ML':
            case 'UTN_IN_DESDE_OESTE_ROT_A_CR2': {
                const ml = elegirCarrilEntradaML();
                const streetEdge = ml === 'ML2' ? 'ml_north_from_rot_L2' : 'ml_north_from_rot';
                const inEdge = ml === 'ML2' ? 'ml2_in_from_rot' : 'ml1_in_from_rot';
                const pre = [lCRWIn, 'ring_crwIn_creOut', 'ring_creOut_creIn', 'ring_creIn_mlOut'];
                // Al Cubierto se entra sin barrera, desde el carril derecho de Maestro López
                if (Math.random() < 0.35 && hayPlazaLibre('ml_a_cubierto')) return [...pre, 'ml_north_from_rot', 'ml_a_cubierto'];
                return [...pre, streetEdge, inEdge, postML(inEdge), 'ml_frontal_tail'];
            }
            case 'UTN_IN_DESDE_CR_ESTE_A_ML': {
                const ml = elegirCarrilEntradaML();
                const streetEdge = ml === 'ML2' ? 'ml_north_from_rot_L2' : 'ml_north_from_rot';
                const inEdge = ml === 'ML2' ? 'ml2_in_from_rot' : 'ml1_in_from_rot';
                return ['cre_west_1', 'cre_west_2', 'cre_west_3', 'ring_creIn_mlOut', streetEdge, inEdge, postML(inEdge), 'ml_frontal_tail'];
            }
            case 'UTN_IN_DESDE_NORTE_A_ML': {
                // Por el cordón chico central, quien baja por Maestro López debe girar en la Rotonda para ingresar a derecha
                const ml = elegirCarrilEntradaML();
                const streetEdge = ml === 'ML2' ? 'ml_north_from_rot_L2' : 'ml_north_from_rot';
                const inEdge = ml === 'ML2' ? 'ml2_in_from_rot' : 'ml1_in_from_rot';
                const pre = [
                    ...lMLS,
                    'ring_mlIn_crwOut',
                    'ring_crwOut_crwIn',
                    'ring_crwIn_creOut',
                    'ring_creOut_creIn',
                    'ring_creIn_mlOut'
                ];
                // Al Cubierto se entra sin barrera, desde el carril derecho de Maestro López
                if (Math.random() < 0.4 && hayPlazaLibre('ml_a_cubierto')) return [...pre, 'ml_north_from_rot', 'ml_a_cubierto'];
                return [...pre, streetEdge, inEdge, postML(inEdge), 'ml_frontal_tail'];
            }

            // --- INGRESOS A LA UTN POR GARITA AV. CRUZ ROJA (CR-2, mano derecha Este -> Rotonda) ---
            case 'UTN_IN_DESDE_ESTE_A_CR2': {
                // Cada conductor va a la playa donde todavía hay lugar (Frontal, Este baja/alta o Norte)
                const dest = elegirAnclaIn([
                    ['cr_inside_to_frontal', 0.36],
                    ['cr_inside_to_este', 0.22],
                    ['cr_inside_to_este_alta', 0.22],
                    ['cr_inside_to_norte', 0.20]
                ]) || 'cr_inside_to_este';
                if (dest === 'cr_inside_to_norte') return ['cre_west_1', 'cr2_in_from_east', 'cr_inside_to_este_alta', 'cr_inside_to_norte'];
                return ['cre_west_1', 'cr2_in_from_east', dest];
            }

            // --- EGRESOS DESDE LAS PLAYAS INTERNAS DEL CAMPUS HACIA LA CIUDAD ---
            case 'UTN_OUT_ML': {
                // En 2-2 solo sale por ML-2; en 1-3 sale por ML-1 y ML-2.
                // Por el cordón chico central, SIEMPRE doblan a derecha (sentido Norte, alejándose de la rotonda).
                let laneOut = 'ml2_out_approach';
                if (ori === '1-3') {
                    laneOut = edges.ml1_out_approach.cars.length <= edges.ml2_out_approach.cars.length
                        ? 'ml1_out_approach'
                        : 'ml2_out_approach';
                }
                // ML-1 sale al carril izquierdo (z = 20.15) y ML-2 al carril derecho (z = 17.65), sin cruzarse
                return laneOut === 'ml1_out_approach'
                    ? [laneOut, 'ml1_exit_to_north', 'ml_north_west_L2']
                    : [laneOut, 'ml2_exit_to_north', 'ml_north_west'];
            }
            case 'UTN_OUT_CR1': {
                // Por el cordón central de Av. Cruz Roja, CR-1 SIEMPRE sale a derecha hacia la Rotonda,
                // y desde la Rotonda distribuye a M. López Norte, Cruz Roja Oeste o retorna hacia Cruz Roja Este.
                const orig = Math.random() < 0.28 ? ['cr1_out_from_norte', 'cr1_out_gate'] : ['cr1_out_from_frontal', 'cr1_out_gate'];
                const r = Math.random();
                let postRot;
                if (r < 0.35) {
                    postRot = ['ring_creIn_mlOut', ...lMLN];
                } else if (r < 0.70) {
                    postRot = ['ring_creIn_mlOut', 'ring_mlOut_mlIn', 'ring_mlIn_crwOut', lCRWOut];
                } else {
                    postRot = ['ring_creIn_mlOut', 'ring_mlOut_mlIn', 'ring_mlIn_crwOut', 'ring_crwOut_crwIn', 'ring_crwIn_creOut', ...lCRE1];
                }
                return [...orig, 'cr1_exit_to_rot', 'cre_west_3', ...postRot];
            }
            default:
                return [lCRWIn, 'ring_crwIn_creOut', ...lCRE1];
        }
    }

    // ========================================================================
    // 4. GESTIÓN DE AGENTES, BARRERAS ALPR Y SIMULACIÓN IDM CONTINUA
    // ========================================================================
    const agents = [];
    let nextAgentId = 1;
    let simPaused = false;
    let manualStepCredit = 0; // Segundos a simular cuando se pulsa "Paso Sig."
    let spawnClock = 0;
    let simTime = 0;
    let statsCiclo = 0;

    // Estado de lectura en las 4 barreras ALPR
    const gateControllers = {
        'CR-2': { activeAgent: null, timer: 0, cooldown: 0 },
        'CR-1': { activeAgent: null, timer: 0, cooldown: 0 },
        'ML-1': { activeAgent: null, timer: 0, cooldown: 0 },
        'ML-2': { activeAgent: null, timer: 0, cooldown: 0 }
    };

    function prioridadVial(a) {
        // _edgePrevio: durante el chequeo OBB de una transición, el auto que SALE del anillo conserva su prioridad de anillo
        // (si no, al pasar a la arista de salida pierde el desempate contra el que espera en la entrada y ambos se traban)
        if (a.edge.isRing || a._edgePrevio?.isRing) return 3;
        if (a.edge.esPlaza) return 1.5;   // quien circula por un pasillo de la playa cede a la calle interna
        if (!GIROS_SECUNDARIOS.has(a.edge.id)) return 2;
        return 1; // Giros secundarios / salidas de playa tienen menor prioridad
    }

    function tieneMasPrioridad(a, b) {
        const pa = prioridadVial(a), pb = prioridadVial(b);
        if (pa !== pb) return pa > pb;
        return a.idNum < b.idNum; // Orden total estricto (imposible formar ciclos de espera!)
    }

    function hayColisionConOtros(x, z, ang, ignoreAgent = null, extraL = 0.08, extraW = 0.04, soloAdelante = false) {
        const fx = Math.sin(ang), fz = Math.cos(ang);
        for (let i = 0; i < agents.length; i++) {
            const other = agents[i];
            if (other === ignoreAgent) continue;
            if (ignoreAgent && ignoraA(ignoreAgent, other)) continue;
            if (soloAdelante) {
                const fwd = (other.wx - x) * fx + (other.wz - z) * fz;
                if (fwd <= 0.35) continue;
                // Si están en aristas laterales convergentes (no es mi misma arista ni mi arista destino directa)
                // y el otro ya está detenido, desempate antisimétrico total para impedir cualquier ciclo de espera!
                if (
                    ignoreAgent &&
                    other.edge !== ignoreAgent.edge &&
                    ignoreAgent.route[ignoreAgent.routeIdx + 1] !== other.edge.id &&
                    other.v < 0.3 &&
                    tieneMasPrioridad(ignoreAgent, other)
                ) {
                    continue;
                }
            }
            if (obbOverlap2D(x, z, ang, other.wx, other.wz, other.heading, extraL, extraW)) {
                return other;
            }
        }
        return null;
    }

    function spawnAgent(tipoRuta, opts = {}) {
        // Egreso desde una plaza: se encola y el auto arranca cuando su pasillo está despejado
        if (tipoRuta.startsWith('UTN_OUT_') && !opts.customRoute) {
            return solicitarSalida(tipoRuta) ? { pendiente: true } : false;
        }
        let route = [...(opts.customRoute || construirRuta(tipoRuta))];
        // Ingreso: reserva una plaza libre de la playa a la que llega la ruta (si no hay lugar, sigue de largo)
        let plazaDestino = null;
        if (tipoRuta.startsWith('UTN_IN_') && ANCLAS_IN.has(route[route.length - 1])) {
            plazaDestino = elegirPlazaLibre(route[route.length - 1]);
            if (!plazaDestino) {
                if (opts.customRoute) return false;
                tipoRuta = Math.random() < 0.5 ? 'PASANTE_ESTE_A_OESTE' : 'PASANTE_OESTE_A_NORTE';
                route = construirRuta(tipoRuta);
            }
        }
        const startIdx = opts.startIdx ?? 0;
        const firstEdge = edges[route[startIdx]];
        if (!firstEdge) return null;

        let sSpawn = Math.min(opts.sOffset ?? 0.5, firstEdge.length - 0.5);
        if (!opts.directPlace && firstEdge.cars.length > 0) {
            const tailCar = firstEdge.cars[0];
            if (tailCar.s < CAR_LENGTH + MIN_GAP + 0.8) {
                return null;
            }
            sSpawn = Math.min(sSpawn, tailCar.s - CAR_LENGTH - MIN_GAP - 0.4);
            if (sSpawn < 0) return null;
        }

        const p0 = firstEdge.sample(sSpawn);
        // Verificación geométrica OBB estricta: jamás spawnear encima o rozando otro auto
        if (hayColisionConOtros(p0.x, p0.z, p0.ang, null, 0.35, 0.08)) {
            return null;
        }
        let aristasPrivadas = [];
        if (plazaDestino) {
            aristasPrivadas = aristasDeLlegada(plazaDestino, route[route.length - 1]);
            route.push(...aristasPrivadas);
        } else if (opts.salidaDe) {
            aristasPrivadas = route.filter(id => edges[id]?.esPlaza);
        }

        const esUTN = tipoRuta.startsWith('UTN_');
        const esIngreso = tipoRuta.startsWith('UTN_IN_');
        const profileType = opts.profileType || (Math.random() < 0.55 ? 1 : (Math.random() < 0.5 ? 2 : 3));
        const profileMap = {
            1: { hex: 0x10b981, css: '#10b981' },
            2: { hex: 0xf59e0b, css: '#f59e0b' },
            3: { hex: 0x0284c7, css: '#0284c7' }
        };

        const idNum = nextAgentId++;
        const agent = {
            id: `gta_${idNum}`,
            idNum,
            esUTN,
            esIngreso,
            tipoRuta,
            plate: randomPlate(),
            profileType,
            profileHex: profileMap[profileType].hex,
            profileCss: profileMap[profileType].css,
            bodyColor: opts.color ?? colorRealista(),
            estilo: opts.estilo || ESTILOS_PESO[Math.floor(Math.random() * ESTILOS_PESO.length)],
            plazaId: plazaDestino?.id || opts.salidaDe?.id || null,
            esSaliente: !!opts.salidaDe,
            dentro: false,
            fuera: false,
            fantasma: false,
            aristasPrivadas,
            route,
            routeIdx: startIdx,
            edge: firstEdge,
            s: sSpawn,
            wx: p0.x,
            wz: p0.z,
            v: opts.initialSpeed ?? (firstEdge.speedLimit * 0.72),
            accel: 0,
            braking: false,
            waitTime: 0,
            gateCleared: false,
            heading: opts.heading ?? (firstEdge.reversa ? p0.ang + Math.PI : p0.ang),
            visuals: null
        };
        if (plazaDestino) {
            plazaDestino.estado = 'reservada';
            plazaDestino.agent = agent;
            ocupacionSucia = true;
        }

        agent.visuals = construirMallaAutoGTA(agent);
        agent.visuals.group.position.set(p0.x, 0, p0.z);
        agent.visuals.group.rotation.y = agent.heading;

        firstEdge.cars.unshift(agent);
        firstEdge.cars.sort((a, b) => a.s - b.s);
        agents.push(agent);
        return agent;
    }

    function liberarPlazaDeAgente(agent) {
        if (!agent.plazaId) return;
        const st = estadoPlaza.get(agent.plazaId);
        if (st && st.agent === agent && (st.estado === 'reservada' || st.estado === 'saliendo')) vaciarPlaza(st);
        for (const id of agent.aristasPrivadas || []) {
            if (agent.edge?.id !== id) borrarAristaPlaya(id);
        }
        agent.aristasPrivadas = [];
        ocupacionSucia = true;
    }

    // Llegó a su plaza: queda estacionado (pasa a la flota estacionada con su mismo color y carrocería)
    function estacionarAgente(agent) {
        const st = estadoPlaza.get(agent.plazaId);
        if (st && st.agent === agent) {
            agent._estacionado = true;
            ponerAutoEnPlaza(st, agent.bodyColor, agent.estilo);
        }
    }

    function removeAgent(agent) {
        if (!agent._estacionado) liberarPlazaDeAgente(agent);
        const edgeActual = agent.edge;
        const idxE = agent.edge.cars.indexOf(agent);
        if (idxE !== -1) agent.edge.cars.splice(idxE, 1);
        const idxA = agents.indexOf(agent);
        if (idxA !== -1) agents.splice(idxA, 1);
        if (agent.visuals?.group) {
            grupoAutosGTA.remove(agent.visuals.group);
        }
        for (const gk of Object.keys(gateControllers)) {
            if (gateControllers[gk].activeAgent === agent) {
                gateControllers[gk].activeAgent = null;
            }
        }
        if (edgeActual?.esPlaza) borrarAristaPlaya(edgeActual.id);
        for (const id of agent.aristasPrivadas || []) borrarAristaPlaya(id);
        agent.aristasPrivadas = [];
        ocupacionSucia = true;
    }

    // Rebalanceo en vivo al cambiar orientación 2-2 / 3-1 / 1-3 (cero choques de frente en carriles reversibles)
    function reevaluarOrientacionEnVivo(modo) {
        // 1) Despejar de inmediato cualquier vehículo que estuviera pisando un carril de garita que acaba de invertir su mano
        const carrilesInvertidos = modo === '3-1'
            ? new Set(['ml1_out_approach', 'ml2_out_approach'])
            : (modo === '1-3'
                ? new Set(['ml1_in_from_rot', 'ml2_in_from_rot', 'ml_inside_to_frontal', 'ml2_inside_to_frontal'])
                : new Set(['ml2_in_from_rot', 'ml2_inside_to_frontal', 'ml1_out_approach']));

        for (const ag of [...agents]) {
            if (carrilesInvertidos.has(ag.edge.id)) {
                removeAgent(ag);
                continue;
            }
            // Quien está saliendo de su plaza hacia un carril que acaba de invertirse: si todavía está en la
            // marcha atrás, cambia su salida por Cruz Roja (CR-1); si ya va por el pasillo, sigue hasta el portón.
            if (ag.esSaliente && ag.route.slice(ag.routeIdx).some(id => carrilesInvertidos.has(id)) && ag.edge.reversa) {
                const st = estadoPlaza.get(ag.plazaId);
                const anc = ['cr1_out_from_frontal', 'cr1_out_from_este', 'cr1_out_from_este_alta', 'cr1_out_from_norte']
                    .find(a => st?.cam?.out[a]);
                if (anc) {
                    const viejo = ag.route[ag.routeIdx + 1];
                    const idFwd = crearAristaPlaya(st.cam.out[anc].f, { speedLimit: 3.9 });
                    ag.route = [...ag.route.slice(0, ag.routeIdx + 1), idFwd, ...continuacionEgreso(anc)];
                    ag.aristasPrivadas = ag.aristasPrivadas.filter(id => id !== viejo).concat(idFwd);
                    borrarAristaPlaya(viejo);
                    ag.tipoRuta = 'UTN_OUT_CR1';
                }
            }
        }

        // 2) Re-rutear en vivo a los conductores que vienen en camino por la rotonda o Maestro López
        let toggle = 0;
        for (const ag of agents) {
            if (!ag.esUTN) continue;

            // Buscar si en los próximos tramos de su ruta iba a doblar a ML-1 o ML-2
            let idxGateIn = -1;
            for (let k = ag.routeIdx + 1; k < ag.route.length; k++) {
                if (ag.route[k] === 'ml1_in_from_rot' || ag.route[k] === 'ml2_in_from_rot') {
                    idxGateIn = k;
                    break;
                }
            }
            if (idxGateIn === -1) continue;

            if (modo === '3-1') {
                const usarML2 = (toggle++ % 2 === 1);
                ag.route[idxGateIn] = usarML2 ? 'ml2_in_from_rot' : 'ml1_in_from_rot';
                ag.route[idxGateIn + 1] = postML(ag.route[idxGateIn]);
                if (idxGateIn - 1 > ag.routeIdx) {
                    ag.route[idxGateIn - 1] = usarML2 ? 'ml_north_from_rot_L2' : 'ml_north_from_rot';
                } else if (usarML2 && ag.edge.id === 'ml_north_from_rot') {
                    // Cambio físico en vivo al 2° carril chico de Maestro López si hay hueco lateral
                    const eL2 = edges.ml_north_from_rot_L2;
                    const sL2 = Math.min(eL2.length - 0.5, ag.s);
                    const pL2 = eL2.sample(sL2);
                    if (!hayColisionConOtros(pL2.x, pL2.z, pL2.ang, ag, 0.35, 0.08)) {
                        const iOld = ag.edge.cars.indexOf(ag);
                        if (iOld !== -1) ag.edge.cars.splice(iOld, 1);
                        ag.edge = eL2;
                        ag.route[ag.routeIdx] = 'ml_north_from_rot_L2';
                        ag.s = sL2;
                        ag.wx = pL2.x;
                        ag.wz = pL2.z;
                        ag.heading = pL2.ang;
                        ag.visuals.group.position.set(pL2.x, 0, pL2.z);
                        ag.visuals.group.rotation.y = pL2.ang;
                        eL2.cars.push(ag);
                        eL2.cars.sort((a, b) => a.s - b.s);
                    }
                }
            } else if (modo === '2-2') {
                ag.route[idxGateIn] = 'ml1_in_from_rot';
                ag.route[idxGateIn + 1] = postML('ml1_in_from_rot');
                if (idxGateIn - 1 > ag.routeIdx && ag.route[idxGateIn - 1] === 'ml_north_from_rot_L2') {
                    ag.route[idxGateIn - 1] = 'ml_north_from_rot';
                }
            } else if (modo === '1-3') {
                // En 1-3 AMBOS carriles de Maestro López son SALIDA: quien venía por la calle sigue derecho hacia el Norte
                const prevId = ag.route[idxGateIn - 1];
                const contNorth = prevId === 'ml_north_from_rot_L2'
                    ? ['ml_north_to_end_L2', 'ml_north_west_L2']
                    : ['ml_north_to_end', 'ml_north_west'];
                liberarPlazaDeAgente(ag);
                ag.plazaId = null;
                ag.route = [...ag.route.slice(0, idxGateIn), ...contNorth];
                ag.esUTN = false;
                ag.esIngreso = false;
            }
        }

        // En 1-3 (Egreso), asegurar flujo visible saliendo por ambos carriles de Maestro López hacia el Norte
        if (modo === '1-3' && (edges.ml1_out_approach.cars.length + edges.ml2_out_approach.cars.length) < 2) {
            encolarRafaga([
                { ruta: 'UTN_OUT_ML' },
                { ruta: 'UTN_OUT_ML' },
                { ruta: 'UTN_OUT_ML' },
                { ruta: 'UTN_OUT_ML' }
            ], 0.45);
        }

        notificarMetricas();
    }

    // Ramas de entrada agrupadas por el arco del anillo al que ceden el paso
    const entradasPorArco = {};
    for (const e of Object.values(edges)) {
        if (e.yieldRingEdge) (entradasPorArco[e.yieldRingEdge] ||= []).push(e);
    }
    // Un auto del anillo cede a uno que ya está entrando solo si le lleva este margen (m) hasta la unión;
    // si están parejos, el del anillo tiene prioridad y el que entra espera.
    const MARGEN_UNION_ANILLO = 2.5;

    // 7.4 m antes del centro del anillo deja el paragolpes delantero a r ≈ 11.0 m (bien detrás de las líneas de Ceda el Paso!)
    const YIELD_STOP_BACKOFF = 7.4;

    // Escaneo de prioridad en la Rotonda (frena siempre AFUERA del anillo sin invadirlo jamás)
    function debeCederPasoEnRotonda(agent) {
        const edge = agent.edge;
        if (!edge.yieldRingEdge) return false;
        const distAlCentroAnillo = edge.length - agent.s;

        // Evaluar desde 22 m antes hasta 5.6 m antes del anillo (una vez pasado 5.6 m ya está adentro y debe despejar!)
        if (distAlCentroAnillo > 22.0 || distAlCentroAnillo < 5.6) return false;

        // 1) ¿Hay espacio libre suficiente en los primeros 9.5 m del anillo adelante?
        let remCheck = 9.5;
        for (let rIdx = agent.routeIdx + 1; rIdx < agent.route.length && remCheck > 0; rIdx++) {
            const eNext = edges[agent.route[rIdx]];
            if (!eNext) break;
            if (eNext.cars.length > 0) {
                const distFirst = (9.5 - remCheck) + eNext.cars[0].s;
                if (distFirst < CAR_LENGTH + MIN_GAP + 0.9) return true;
            }
            remCheck -= eNext.length;
        }

        // 2) Escanear 17 m aguas arriba por los arcos del anillo para asegurar hueco completo de incorporación
        const prevRingMap = {
            ring_creOut_creIn: 'ring_crwIn_creOut',
            ring_crwIn_creOut: 'ring_crwOut_crwIn',
            ring_crwOut_crwIn: 'ring_mlIn_crwOut',
            ring_mlIn_crwOut: 'ring_mlOut_mlIn',
            ring_mlOut_mlIn: 'ring_creIn_mlOut',
            ring_creIn_mlOut: 'ring_creOut_creIn'
        };
        let scanArcId = edge.yieldRingEdge;
        let distUp = 0;
        while (scanArcId && distUp < 17.5) {
            const arc = edges[scanArcId];
            if (!arc) break;
            // 3) Un auto de OTRA rama que ya cruzó su Ceda el Paso aguas arriba entra al anillo antes que yo:
            //    si entramos los dos a la vez nos encontramos en la unión y la rotonda chica se traba.
            if (scanArcId !== edge.yieldRingEdge || distUp === 0) {
                for (const eIn of entradasPorArco[scanArcId] || []) {
                    if (eIn === edge || scanArcId === edge.yieldRingEdge) continue;
                    if (eIn.cars.some(c => (eIn.length - c.s) < 5.6)) return true;
                }
            }
            if (arc.cars.length > 0) {
                const leader = arc.cars[arc.cars.length - 1];
                const distToConflict = distUp + (arc.length - leader.s);
                if (distToConflict < 17.5) return true;
            }
            distUp += arc.length;
            scanArcId = prevRingMap[scanArcId];
        }

        return false;
    }

    // Verifica si un vehículo saliendo del campus debe ceder el paso antes de incorporarse a derecha en su mano
    const GIROS_SECUNDARIOS = new Set([
        'ml1_exit_to_north',
        'ml2_exit_to_north',
        'cr1_exit_to_rot'
    ]);

    function debeCederPasoEnCruceT(agent) {
        const id = agent.edge.id;
        if (!GIROS_SECUNDARIOS.has(id)) return false;
        if (agent.s > 1.8) return false;

        const pCross = agent.edge.sample(Math.min(agent.edge.length, 8.5));
        // Sentido en que queda el auto al incorporarse: la mano contraria (del otro lado del cordón) no importa
        const pFin = agent.edge.sample(agent.edge.length);
        const fxFin = Math.sin(pFin.ang), fzFin = Math.cos(pFin.ang);
        // Paciencia: tras esperar un rato, se conforma con un hueco más chico (como cualquier conductor)
        const margen = agent.waitTime > 7 ? 14.0 : 28.0;
        for (let i = 0; i < agents.length; i++) {
            const c = agents[i];
            if (c === agent || GIROS_SECUNDARIOS.has(c.edge.id)) continue;
            // Los que vienen detrás por la misma salida (o se suman a ella) no son tránsito al que ceder
            if (c.route[c.routeIdx + 1] === id || ignoraA(agent, c)) continue;
            const d = Math.hypot(c.wx - pCross.x, c.wz - pCross.z);
            if (d > 28.0) continue;
            const contramano = (Math.sin(c.heading) * fxFin + Math.cos(c.heading) * fzFin) < -0.3;
            if (contramano && d > 5.0) continue;
            const yaPaso = ((c.wx - pCross.x) * fxFin + (c.wz - pCross.z) * fzFin) > 2.0;   // ya se alejó del empalme
            if (yaPaso && !contramano && d > 6.0) continue;
            // Margen de 28 m (~2.5 s) para no salir del portón justo delante de un auto que viene a 40 km/h
            if (d < margen && c.v > 0.5) return c;
            if (d < 9.5) return c;
        }
        return null;
    }
    function barreraHabilitadaParaAgente(gateId, esIngreso) {
        const ori = getOrientacion();
        if (gateId === 'CR-2') return esIngreso;
        if (gateId === 'CR-1') return !esIngreso;
        if (gateId === 'ML-1') {
            if (ori === '1-3') return !esIngreso;
            return esIngreso;
        }
        if (gateId === 'ML-2') {
            if (ori === '3-1') return esIngreso;
            return !esIngreso;
        }
        return true;
    }

    function actualizarBarrerasALPR(dt) {
        for (const gateId of Object.keys(gateControllers)) {
            const ctrl = gateControllers[gateId];
            if (ctrl.cooldown > 0) ctrl.cooldown = Math.max(0, ctrl.cooldown - dt);

            if (ctrl.activeAgent) {
                ctrl.timer -= dt;
                if (ctrl.timer <= 0) {
                    const ag = ctrl.activeAgent;
                    ctrl.activeAgent = null;
                    ctrl.cooldown = 0.45;
                    ag.gateCleared = true;
                    if (ag.esIngreso) ag.dentro = true;   // ya está adentro del campus (cuenta en la ocupación)
                    else ag.fuera = true;                 // ya salió del campus
                    ocupacionSucia = true;
                    statsCiclo++;
                    onDespachoGarita?.({
                        agent: ag,
                        gateId,
                        esIngreso: ag.esIngreso,
                        ciclo: statsCiclo
                    });
                }
            }
        }
    }

    // Ecuación IDM (Intelligent Driver Model)
    function calcularAceleracionIDM(v, v0, gap, dv) {
        const aMax = 4.2;
        const bComf = 4.8;
        const T = 0.78;
        const sStar = MIN_GAP + Math.max(0, v * T + (v * dv) / (2 * Math.sqrt(aMax * bComf)));
        const safeGap = Math.max(0.15, gap);
        const ratioV = v / Math.max(1, v0);
        const acc = aMax * (1 - Math.pow(ratioV, 4) - Math.pow(sStar / safeGap, 2));
        return Math.max(-9.5, Math.min(aMax, acc));
    }

    // Distancia (m) en la que dos carriles que convergen se ordenan en fila india, y tramo inicial de una
    // bifurcación en el que los dos carriles todavía se pisan.
    const ZONA_CONVERGENCIA = 30.0;
    const ZONA_BIFURCACION = 7.0;

    // Un auto parado en la línea de una salida de garita (todavía cediendo el paso) no es líder de nadie:
    // si lo fuera, el auto de la calle lo esperaría y él esperaría al de la calle (bloqueo mutuo).
    function esperandoEnSalidaGarita(c) {
        return GIROS_SECUNDARIOS.has(c.edge.id) && c.s <= 1.8;
    }

    function liderVirtualHermanos(ag) {
        const edge = ag.edge;
        let best = null;
        const considerar = (gap, v, car) => {
            if (ignoraA(ag, car)) return;
            if (!best || gap < best.gap) best = { gap, v, car };
        };

        // a) Convergencia: el más cercano al punto de unión va adelante (empate por id, orden total sin ciclos)
        const rem = edge.length - ag.s;
        if (edge.mergeSiblings.length > 0 && rem < ZONA_CONVERGENCIA && !esperandoEnSalidaGarita(ag)) {
            for (const sib of edge.mergeSiblings) {
                for (const c of sib.cars) {
                    if (esperandoEnSalidaGarita(c)) continue;
                    const remC = sib.length - c.s;
                    if (remC < rem || (remC === rem && c.idNum < ag.idNum)) {
                        considerar(rem - remC - CAR_LENGTH, c.v, c);
                    }
                }
            }
        }

        // b) Bifurcación en mi arista actual: autos del carril hermano que todavía están sobre el tramo común
        if (ag.s < ZONA_BIFURCACION) {
            for (const sib of edge.divergeSiblings) {
                for (const c of sib.cars) {
                    if (c.s < ZONA_BIFURCACION && (c.s > ag.s || (c.s === ag.s && c.idNum < ag.idNum))) {
                        considerar(c.s - ag.s - CAR_LENGTH, c.v, c);
                    }
                }
            }
        }

        // c) Bifurcación en mi próxima arista: también cuentan los autos recién salidos por el carril hermano
        const nextE = edges[ag.route[ag.routeIdx + 1]];
        const distNext = edge.length - ag.s;
        if (nextE && distNext < 28.0) {
            for (const sib of nextE.divergeSiblings) {
                if (sib === edge) continue;
                for (const c of sib.cars) {
                    if (c.s < ZONA_BIFURCACION) considerar(distNext + c.s - CAR_LENGTH, c.v, c);
                }
            }
        }
        return best;
    }

    // ¿Está ocupado el arranque de una arista (o de las que nacen en el mismo punto)?
    // Devuelve el auto que ocupa el arranque (o null)
    function inicioOcupado(nextEdge, ag = null) {
        if (nextEdge.cars.length > 0 && nextEdge.cars[0].s < CAR_LENGTH + 1.0 && !ignoraA(ag, nextEdge.cars[0])) return nextEdge.cars[0];
        for (const sib of nextEdge.divergeSiblings || []) {
            if (sib.cars.length > 0 && sib.cars[0].s < CAR_LENGTH + 1.0 && !ignoraA(ag, sib.cars[0])) return sib.cars[0];
        }
        return null;
    }

    // --- Destrabe de esperas circulares (A espera a B, B a C, C a A): sin esto, una ronda de autos frenados
    // que se esperan entre sí (típico en pasillos y empalmes de la playa) quedaría trabada para siempre.
    // Cada auto anota a quién espera (_bloq); si la cadena de esperas vuelve sobre sí misma, uno de la ronda
    // deja de esperar a su bloqueador unos segundos y avanza (el de la calle principal antes que el del pasillo).
    function ignoraA(ag, otro) {
        return !!(ag && otro && ag.ignorar && ag.ignorarT > 0 && ag.ignorar.has(otro));
    }
    let relojCiclos = 0;
    function destrabarCiclos(dt) {
        relojCiclos += dt;
        if (relojCiclos < 0.5) return;
        relojCiclos = 0;
        const estado = new Map();   // agente -> 1 en la cadena actual, 2 ya revisado
        for (const inicio of agents) {
            if (estado.has(inicio) || inicio.waitTime < 2.0) continue;
            const cadena = [];
            let a = inicio;
            while (a && a.waitTime >= 1.0 && !estado.has(a) && agents.includes(a) && cadena.length < 60) {
                estado.set(a, 1);
                cadena.push(a);
                a = a._bloq;
            }
            if (a && estado.get(a) === 1) {
                const ciclo = cadena.slice(cadena.indexOf(a));
                if (ciclo.length >= 2) {
                    // No se rompe un seguimiento en el mismo carril (sería chocar al de adelante)
                    const elegibles = ciclo.filter(c => c._motivo !== 'm2' && c._motivo !== 'm3');
                    const pool = elegibles.length ? elegibles : ciclo;
                    pool.sort((x, y) => (prioridadVial(y) - prioridadVial(x)) || ((x.edge.esPlaza ? 1 : 0) - (y.edge.esPlaza ? 1 : 0)) || (y.waitTime - x.waitTime));
                    const elegido = pool[0];
                    if (elegido._bloq) {
                        if (!(elegido.ignorarT > 0)) elegido.ignorar = new Set();
                        elegido.ignorar.add(elegido._bloq);
                        elegido.ignorarT = 3.5;
                    }
                }
            }
            for (const c of cadena) estado.set(c, 2);
        }
    }

    function stepFisicaGTA(dt) {
        simTime += dt;
        actualizarBarrerasALPR(dt);
        procesarSalidasPendientes(dt);
        destrabarCiclos(dt);

        // Ordenar autos dentro de cada arista
        for (const k of Object.keys(edges)) {
            edges[k].cars.sort((a, b) => a.s - b.s);
        }

        // 1. Calcular aceleración de cada vehículo (Multi-Edge Lookahead 28m + Cono Frontal 2D + Rotonda + Barreras)
        for (const ag of agents) {
            const edge = ag.edge;
            const idxInEdge = edge.cars.indexOf(ag);
            // Destrabe en los pasillos: si dos autos de la playa se esperan mutuamente (de frente en un pasillo
            // angosto, uno saliendo marcha atrás, etc.), tras unos segundos uno sigue sin esperar al otro.
            if (ag.ignorarT > 0) {
                ag.ignorarT -= dt;
                if (ag.ignorarT <= 0) ag.ignorar = null;
            }
            // _motivo / _bloq: qué limita al auto y a quién espera (lo usa destrabarCiclos)
            let minGap = 999; ag._motivo = ''; ag._bloq = null;
            let leadVel = edge.speedLimit;

            // A) Vehículo inmediatamente adelante en la misma arista
            if (idxInEdge < edge.cars.length - 1) {
                const leader = edge.cars[idxInEdge + 1];
                minGap = leader.s - ag.s - CAR_LENGTH; ag._motivo = 'm2'; ag._bloq = leader;
                leadVel = leader.v;
            } else {
                // B) Multi-Edge Lookahead (hasta 28 m a través de todas las aristas siguientes de la ruta!)
                // Imprescindible en la rotonda chica donde cada arco mide apenas 1.9 m a 6 m
                let distAcum = edge.length - ag.s;
                for (let k = ag.routeIdx + 1; k < ag.route.length && distAcum < 28.0; k++) {
                    const nextE = edges[ag.route[k]];
                    if (!nextE) break;
                    if (nextE.cars.length > 0) {
                        const tailNext = nextE.cars[0];
                        const gapNext = distAcum + tailNext.s - CAR_LENGTH;
                        if (gapNext < minGap) {
                            minGap = gapNext; ag._motivo = 'm3'; ag._bloq = tailNext;
                            leadVel = tailNext.v;
                        }
                        break;
                    }
                    distAcum += nextE.length;
                }
            }

            // B1-ter) Cremallera entre carriles hermanos (convergencia / bifurcación)
            const lv = liderVirtualHermanos(ag);
            if (lv && lv.gap < minGap) {
                minGap = lv.gap; ag._motivo = 'm4'; ag._bloq = lv.car;
                leadVel = lv.v;
            }

            // B1-bis) Zipper-merge cooperativo: si soy un arco del anillo y un auto de una rama de entrada YA cruzó la línea de Ceda el Paso (< 5.6 m),
            // desacelero suavemente para dejarlo terminar de incorporarse en vez de trabarnos esquina con esquina!
            if (edge.isRing) {
                for (let j = 0; j < agents.length; j++) {
                    const entering = agents[j];
                    if (entering.edge.yieldRingEdge === edge.id) {
                        const remEnter = entering.edge.length - entering.s;
                        // Solo cedo si el que entra está más cerca del punto de unión que yo (si yo ya estoy encima de la
                        // unión, paso yo y él espera) y si realmente avanza: si está detenido (anillo lleno), esperarlo
                        // traba la rotonda entera.
                        if (remEnter < 5.6 && entering.v > 0.3 && (edge.length - ag.s) > remEnter + MARGEN_UNION_ANILLO) {
                            const mergeGap = (edge.length - ag.s) + (2.0 - remEnter) - CAR_LENGTH;
                            if (mergeGap < minGap) {
                                minGap = Math.max(0.2, mergeGap); ag._motivo = 'm5'; ag._bloq = entering;
                                leadVel = entering.v;
                            }
                        }
                    }
                }
            }
            // B2) Sensor de Cono Frontal 2D en Espacio Mundo (solo evita choques en convergencias; un auto en el anillo NO frena por autos esperando afuera!)
            // En marcha atrás el sensor mira hacia donde se mueve el auto (la cola)
            const hMov = edge.reversa ? ag.heading + Math.PI : ag.heading;
            const fx = Math.sin(hMov), fz = Math.cos(hMov);
            const rx = Math.cos(hMov), rz = -Math.sin(hMov);
            for (let j = 0; j < agents.length; j++) {
                const other = agents[j];
                if (other === ag || ignoraA(ag, other)) continue;
                // Quien ya circula DENTRO del anillo nunca frena por un auto que está esperando en una rama de entrada afuera
                if (ag.edge.isRing && other.edge.yieldRingEdge && (other.edge.length - other.s) >= 4.2) continue;
                // Y quien ya cruzó la línea de Ceda el Paso no frena por el auto del anillo que le está cediendo (B1-bis):
                // si frenaran los dos, la rotonda chica queda trabada para siempre.
                if (
                    ag.edge.yieldRingEdge &&
                    other.edge.id === ag.edge.yieldRingEdge &&
                    (ag.edge.length - ag.s) < 5.6 &&
                    (other.edge.length - other.s) > (ag.edge.length - ag.s) + MARGEN_UNION_ANILLO
                ) continue;

                const dx = other.wx - ag.wx;
                const dz = other.wz - ag.wz;
                if (dx * dx + dz * dz > 196) continue; // > 14 m

                const hOther = other.edge.reversa ? other.heading + Math.PI : other.heading;
                const cosHeading = fx * Math.sin(hOther) + fz * Math.cos(hOther);
                const lat = Math.abs(dx * rx + dz * rz);
                if (cosHeading < -0.55 && lat > 2.15) continue;

                const fwd = dx * fx + dz * fz;
                if (fwd > 0.45 && fwd < 12.5 && lat < 1.95) {
                    let deboFrenar = true;
                    const esLateralConvergente =
                        other.edge !== ag.edge &&
                        ag.route[ag.routeIdx + 1] !== other.edge.id;
                    // En los pasillos de la playa todos se ven y se esperan (no hay prioridad de paso que valga)
                    // En la playa solo se aplica la prioridad entre autos que se cruzan en ángulo; al que va
                    // adelante en el mismo sentido siempre se lo espera
                    const enPlaya = ag.edge.esPlaza || other.edge.esPlaza;
                    const cruce = enPlaya ? (cosHeading < 0.75 && (fwd < 6.0 || other.v < 0.3)) : (fwd < 3.5 || other.v < 0.3);
                    if (esLateralConvergente && cruce && tieneMasPrioridad(ag, other)) {
                        deboFrenar = false;
                    }
                    if (deboFrenar) {
                        const wGap = fwd - CAR_LENGTH - 0.30;
                        if (wGap < minGap) {
                            minGap = wGap; ag._motivo = 'm6'; ag._bloq = other;
                            leadVel = Math.min(leadVel, other.v);
                        }
                    }
                }
            }

            // C) Regla Ceda el Paso al entrar a la Rotonda: frena en YIELD_STOP_BACKOFF (6.2 m antes del anillo, detrás de las rayas blancas!)
            if (debeCederPasoEnRotonda(ag)) {
                const sLineaCeda = Math.max(0, edge.length - YIELD_STOP_BACKOFF);
                const stopGap = (sLineaCeda - ag.s) + MIN_GAP;
                if (stopGap < minGap) {
                    minGap = Math.max(0.08, stopGap); ag._motivo = 'm7'; ag._bloq = null;
                    leadVel = 0;
                }
            }

            // C-bis) Ceda el Paso en salidas de garita / giros a la izquierda (frena en s = 0.4 m detrás de la vereda!)
            const cederA = debeCederPasoEnCruceT(ag);
            if (cederA) {
                const stopGap = (0.4 - ag.s) + MIN_GAP;
                if (stopGap < minGap) {
                    minGap = Math.max(0.08, stopGap); ag._motivo = 'm8'; ag._bloq = cederA;
                    leadVel = 0;
                }
            }
            // D) Regla de Barrera ALPR y Loop Inductivo
            if (edge.gateId && edge.stopOffset !== null && !ag.gateCleared) {
                const ctrl = gateControllers[edge.gateId];
                const distAlLoop = edge.stopOffset - ag.s;
                const stopGap = distAlLoop + MIN_GAP; // IDM frena a distancia MIN_GAP -> queda clavado en s = stopOffset!
                if (distAlLoop >= -2.5) {
                    if (stopGap < minGap) {
                        minGap = Math.max(0.1, stopGap); ag._motivo = 'm9'; ag._bloq = null;
                        leadVel = 0;
                    }
                    // Cuando el auto llega sobre el Loop y reduce velocidad, dispara lectura ALPR / Ticket QR
                    if (distAlLoop <= 3.2 && ag.v < 2.2 && ctrl.activeAgent === null && ctrl.cooldown <= 0) {
                        ctrl.activeAgent = ag;
                        // Con saldo: lectura rápida ALPR (~1.1s); Sin Saldo / Visitante QR: ~2.3s
                        ctrl.timer = ag.profileType === 1 ? 1.15 : 2.35;
                    }
                }
            }

            // E) Fin de maniobra en la playa: se detiene justo al final (queda estacionado o cambia a marcha adelante)
            if (edge.esPlaza && (edge.reversa || ag.routeIdx === ag.route.length - 1)) {
                const stopGap = (edge.length - ag.s) + MIN_GAP + 0.25;
                if (stopGap < minGap) {
                    minGap = stopGap; ag._motivo = 'm10'; ag._bloq = null;
                    leadVel = 0;
                }
            }

            // Al aproximarse a los últimos 24 m antes de una rotonda, todo conductor reduce preventivamente a ~5.0 m/s
            // (así su distancia de frenado es < 2 m y jamás se pasa de la línea exterior de Ceda el Paso!)
            let vDeseada = edge.speedLimit;
            if (edge.yieldRingEdge && (edge.length - ag.s) < 24.0) {
                vDeseada = Math.min(vDeseada, 4.9);
            } else if (edge.length - ag.s < 12 && ag.route[ag.routeIdx + 1]) {
                vDeseada = Math.min(edge.speedLimit, edges[ag.route[ag.routeIdx + 1]].speedLimit * 1.1);
            }

            ag.accel = calcularAceleracionIDM(ag.v, vDeseada, minGap, ag.v - leadVel);
            ag.braking = ag.accel < -0.95 || (ag.v < 0.45 && minGap < 4.5);
        }

        // 2. Integrar velocidades con Hard-Stop OBB Solver (0% penetración física garantizada)
        const blinkOn = Math.floor(simTime * 3.6) % 2 === 0;
        const paraBorrar = [];

        // Procesar primero los autos dentro del anillo y los más adelantados en cada arista
        const ordenPaso = [...agents].sort((a, b) => {
            if (a.edge.isRing !== b.edge.isRing) return a.edge.isRing ? -1 : 1;
            return b.s - a.s;
        });

        for (const ag of ordenPaso) {
            const prevEdge = ag.edge;
            const prevRouteIdx = ag.routeIdx;
            const prevS = ag.s;
            const prevWx = ag.wx;
            const prevWz = ag.wz;
            const prevHeading = ag.heading;

            ag.v = Math.max(0, ag.v + ag.accel * dt);
            if (ag.v < 0.35) ag.waitTime += dt;
            else ag.waitTime = 0;

            ag.s += ag.v * dt;

            // Clamp duro contra el auto de adelante en la misma arista
            const myIdxNow = ag.edge.cars.indexOf(ag);
            if (myIdxNow >= 0 && myIdxNow < ag.edge.cars.length - 1) {
                const leader = ag.edge.cars[myIdxNow + 1];
                const maxAllowedS = leader.s - (CAR_LENGTH + 0.9);
                if (ag.s > maxAllowedS) {
                    ag.s = Math.max(prevS, maxAllowedS);
                    if (ag.s > maxAllowedS) ag.s = prevS;
                    ag.v = 0;
                    ag.braking = true;
                }
            }

            // Transición a la siguiente arista del grafo si superó el final
            while (ag.s >= ag.edge.length) {
                const exceso = ag.s - ag.edge.length;
                const nextIdx = ag.routeIdx + 1;
                if (nextIdx >= ag.route.length) {
                    paraBorrar.push(ag);
                    break;
                }
                const nextEdge = edges[ag.route[nextIdx]];
                if (!nextEdge) {
                    paraBorrar.push(ag);
                    break;
                }
                const ocupaInicio = inicioOcupado(nextEdge, ag);
                if (ocupaInicio) {
                    ag._motivo = 'inicio';
                    ag._bloq = ocupaInicio;
                    ag.s = ag.edge.length - 0.05;
                    ag.v = 0;
                    ag.braking = true;
                    break;
                }

                const oldIdx = ag.edge.cars.indexOf(ag);
                if (oldIdx !== -1) ag.edge.cars.splice(oldIdx, 1);

                // Fin de la marcha atrás: frena, pone primera y arranca; la plaza queda libre
                if (ag.edge.reversa) {
                    ag.v = 0;
                    const st = estadoPlaza.get(ag.plazaId);
                    if (st && st.agent === ag) vaciarPlaza(st);
                }
                if (ag.edge.id === 'cubierto_a_ml') { ag.fuera = true; ocupacionSucia = true; }
                if (nextEdge.id === 'ml_a_cubierto' && ag.esIngreso) { ag.dentro = true; ocupacionSucia = true; }

                ag.routeIdx = nextIdx;
                ag.edge = nextEdge;
                ag.s = Math.min(exceso, nextEdge.length - 0.1);
                ag.gateCleared = false;
                nextEdge.cars.unshift(ag);
                nextEdge.cars.sort((a, b) => a.s - b.s);
            }

            if (paraBorrar.includes(ag)) continue;

            // 3. Cinemática Pure-Pursuit (lookahead suave de 2.4 m)
            const posActual = ag.edge.sample(ag.s);
            let lookSample = null;
            // En la playa se mira más cerca (maniobras cerradas) y nunca más allá del fin de una marcha atrás
            const look = ag.edge.esPlaza ? 1.6 : 2.4;
            if (ag.s + look <= ag.edge.length) {
                lookSample = ag.edge.sample(ag.s + look);
            } else {
                const nextE = edges[ag.route[ag.routeIdx + 1]];
                if (nextE && !ag.edge.reversa) lookSample = nextE.sample(Math.min(nextE.length, (ag.s + look) - ag.edge.length));
                else lookSample = posActual;
            }

            const dx = lookSample.x - posActual.x;
            const dz = lookSample.z - posActual.z;
            let targetHeading = (dx * dx + dz * dz > 0.01) ? Math.atan2(dx, dz) : posActual.ang;
            if (ag.edge.reversa) targetHeading += Math.PI;   // marcha atrás: la trompa mira al revés del avance

            let diff = targetHeading - ag.heading;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const turnRate = Math.min(1, dt * (2.5 + ag.v * 0.85));
            const candHeading = ag.heading + diff * turnRate;

            // 4. Verificación dura OBB SAT en 2D SOLO hacia adelante (impide penetrar al de adelante sin imantar al de adelante con el de atrás!)
            if (ag.s !== prevS || ag.edge !== prevEdge) {
                ag._edgePrevio = prevEdge;
                const angMov = ag.edge.reversa ? candHeading + Math.PI : candHeading;
                const hitOther = hayColisionConOtros(posActual.x, posActual.z, angMov, ag, -0.10, -0.02, true);
                ag._edgePrevio = null;
                if (hitOther) {
                    ag._motivo = 'obb:' + hitOther.id;
                    ag._bloq = hitOther;
                    if (ag.edge !== prevEdge) {
                        const curIdx = ag.edge.cars.indexOf(ag);
                        if (curIdx !== -1) ag.edge.cars.splice(curIdx, 1);
                        ag.edge = prevEdge;
                        ag.routeIdx = prevRouteIdx;
                        prevEdge.cars.push(ag);
                        prevEdge.cars.sort((a, b) => a.s - b.s);
                    }
                    ag.s = prevS;
                    ag.wx = prevWx;
                    ag.wz = prevWz;
                    ag.heading = prevHeading;
                    ag.v = 0;
                    ag.braking = true;
                } else {
                    ag.wx = posActual.x;
                    ag.wz = posActual.z;
                    ag.heading = candHeading;
                }
            }

            const vis = ag.visuals;
            vis.group.position.set(ag.wx, 0, ag.wz);
            vis.group.rotation.y = ag.heading;

            // Luces de freno en vivo
            vis.brL.material = ag.braking ? matBrakeOn : matBrakeOff;
            vis.brR.material = ag.braking ? matBrakeOn : matBrakeOff;

            // Guiños intermitentes antes de doblar
            const nextEdgeObj = edges[ag.route[ag.routeIdx + 1]];
            const sig = ag.edge.turnSignal || (ag.edge.length - ag.s < 18 && nextEdgeObj ? nextEdgeObj.turnSignal : 0);
            vis.blL.material = (sig < 0 && blinkOn) ? matBlinkOn : matBlinkOff;
            vis.blR.material = (sig > 0 && blinkOn) ? matBlinkOn : matBlinkOff;
        }

        for (const dead of paraBorrar) {
            if (dead.esIngreso && dead.plazaId && dead.edge?.esPlaza) estacionarAgente(dead);
            removeAgent(dead);
        }

        // Aristas privadas que su auto ya dejó atrás
        for (const ag of agents) {
            if (!ag.aristasPrivadas || ag.aristasPrivadas.length === 0) continue;
            ag.aristasPrivadas = ag.aristasPrivadas.filter(id => {
                const k = ag.route.indexOf(id);
                if (k !== -1 && k < ag.routeIdx) { borrarAristaPlaya(id); return false; }
                return true;
            });
        }
        notificarOcupacionSiCambio();

        // Tráfico urbano continuo de fondo (como en GTA: la ciudad siempre respira)
        spawnClock += dt;
        if (spawnClock >= 1.65 && agents.length < 52) {
            spawnClock = 0;
            spawnearTraficoUrbanoFondo();
        }
    }

    function spawnearTraficoUrbanoFondo() {
        const opcionesPasantes = [
            'PASANTE_OESTE_A_ESTE',
            'PASANTE_OESTE_A_NORTE',
            'PASANTE_ESTE_A_OESTE',
            'PASANTE_ESTE_A_NORTE',
            'PASANTE_NORTE_A_OESTE',
            'PASANTE_NORTE_A_ESTE'
        ];
        const r = Math.random();
        if (r < 0.72) {
            const pick = opcionesPasantes[Math.floor(Math.random() * opcionesPasantes.length)];
            spawnAgent(pick);
        } else if (r < 0.88) {
            // Goteo orgánico de alumnos/docentes llegando
            const inPick = Math.random() < 0.5 ? 'UTN_IN_DESDE_OESTE_A_ML' : 'UTN_IN_DESDE_ESTE_A_CR2';
            spawnAgent(inPick);
        } else {
            // Goteo orgánico de algún vehículo saliendo del campus
            const outPick = Math.random() < 0.5 ? 'UTN_OUT_ML' : 'UTN_OUT_CR1';
            spawnAgent(outPick);
        }
    }

    // Cálculo de métricas reales de colas y estado físico de la Rotonda
    function obtenerMetricas() {
        let mlIn = 0, mlOut = 0, crIn = 0, crOut = 0;
        let autosEnAnillo = 0;
        let autosDetenidosEnAnillo = 0;

        for (const ag of agents) {
            if (ag.edge.isRing) {
                autosEnAnillo++;
                // Solo contar como realmente "trabado en el anillo" si lleva > 1.8 s detenido (no un simple paso lento)
                if (ag.v < 0.45 && ag.waitTime > 1.8) autosDetenidosEnAnillo++;
            }
            if (ag.esUTN) {
                if (ag.esIngreso) {
                    // Contar autos esperando antes de cruzar la barrera
                    if (!ag.gateCleared && (
                        ag.edge.id.startsWith('ml') ||
                        (ag.route.some(r => r.startsWith('ml1_in') || r.startsWith('ml2_in')) && ag.routeIdx < ag.route.length - 1)
                    )) {
                        mlIn++;
                    } else if (!ag.gateCleared && (
                        ag.edge.id.startsWith('cr') ||
                        (ag.route.some(r => r.startsWith('cr2_in')) && ag.routeIdx < ag.route.length - 1)
                    )) {
                        crIn++;
                    }
                } else if (!ag.gateCleared) {
                    if (ag.edge.id.startsWith('ml')) mlOut++;
                    else if (ag.edge.id.startsWith('cr')) crOut++;
                }
            }
        }

        // Medir el spillback físico real en los 2 carriles chicos de Maestro López y el Anillo de la Rotonda
        const detenidosEnMLCalle =
            edges.ml_north_from_rot.cars.filter(c => c.v < 1.2).length +
            edges.ml_north_from_rot_L2.cars.filter(c => c.v < 1.2).length;
        const detenidosAccesoRot = ['crw_in', 'cre_west_3', 'cre_west_2_L2', 'ml_south_2', 'ml_south_2_L2']
            .reduce((acc, id) => acc + edges[id].cars.filter(c => c.v < 0.6 && c.waitTime > 2.0).length, 0);

        // Solo marcar COLAPSO / GRIDLOCK cuando de verdad hay autos clavados en el anillo por spillback de Maestro López
        let nivelRotonda = 'fluida';
        if (autosDetenidosEnAnillo >= 1 && detenidosEnMLCalle >= 4) {
            nivelRotonda = 'colapso';
        } else if (detenidosEnMLCalle >= 3 || detenidosAccesoRot >= 2 || autosDetenidosEnAnillo >= 1) {
            nivelRotonda = 'congestion';
        }

        return {
            mlCount: mlIn + mlOut,
            crCount: crIn + crOut,
            mlIn,
            mlOut,
            crIn,
            crOut,
            totalUTNQueue: mlIn + mlOut + crIn + crOut,
            totalActiveCars: agents.length,
            nivelRotonda,
            autosEnAnillo,
            autosDetenidosEnAnillo,
            detenidosAccesoRot,
            ciclo: statsCiclo
        };
    }

    let metricTimer = 0;
    function notificarMetricas() {
        onCambioEstadoColas?.(obtenerMetricas());
    }

    // Sembrar tráfico inicial en movimiento para que el mapa arranque vivo desde el segundo 0
    function poblarTraficoInicial() {
        spawnAgent('PASANTE_OESTE_A_ESTE', { sOffset: 22 });
        spawnAgent('PASANTE_ESTE_A_OESTE', { sOffset: 45 });
        spawnAgent('PASANTE_NORTE_A_OESTE', { sOffset: 35 });
        spawnAgent('PASANTE_OESTE_A_NORTE', { sOffset: 8 });
        spawnAgent('UTN_IN_DESDE_OESTE_A_ML', { sOffset: 2 });
        spawnAgent('UTN_IN_DESDE_ESTE_A_CR2', { sOffset: 15 });
        notificarMetricas();
    }

    // ========================================================================
    // 5. ESCENARIOS MASIVOS (HORA PICO INGRESO / HORA PICO EGRESO / +4 AUTOS)
    // ========================================================================
    const colaSpawnPendiente = [];
    let pendingSpawnTimer = 0;

    function encolarRafaga(listaRutas, intervalo = 0.42) {
        for (const item of listaRutas) {
            colaSpawnPendiente.push({ ...item, delay: intervalo });
        }
    }

    function limpiarEscenaTrafico() {
        while (agents.length > 0) {
            removeAgent(agents[agents.length - 1]);
        }
        for (const sp of salidasPendientes) sp.st.salidaPendiente = false;
        salidasPendientes.length = 0;
        for (const gk of Object.keys(gateControllers)) {
            gateControllers[gk].activeAgent = null;
            gateControllers[gk].timer = 0;
            gateControllers[gk].cooldown = 0;
        }
    }

    function lanzarHoraPico(tipo) {
        colaSpawnPendiente.length = 0;
        limpiarEscenaTrafico();
        simPaused = false;

        if (tipo === 'in') {
            const ori = getOrientacion();
            if (ori !== '1-3') {
                // Poblar cola de entrada en Maestro López respetando orientación (2-2 = solo ML-1; 3-1 = ML-1 + ML-2)
                const ml1LoopS = edges.ml1_in_from_rot.stopOffset || 35;
                const ml2LoopS = edges.ml2_in_from_rot.stopOffset || 35;
                for (let k = 0; k < 5; k++) {
                    const useML2 = (ori === '3-1' && k % 2 === 1);
                    const edgeId = useML2 ? 'ml2_in_from_rot' : 'ml1_in_from_rot';
                    const rank = useML2 ? Math.floor(k / 2) : (ori === '3-1' ? Math.floor(k / 2) : k);
                    const sPos = (useML2 ? ml2LoopS : ml1LoopS) - rank * (CAR_LENGTH + MIN_GAP + 0.5);
                    if (sPos > 1) {
                        spawnAgent('UTN_IN_DESDE_OESTE_A_ML', {
                            customRoute: [edgeId, postML(edgeId), 'ml_frontal_tail'],
                            sOffset: sPos,
                            initialSpeed: 0.5,
                            profileType: k < 2 ? 3 : 2,
                            directPlace: true
                        });
                    }
                }

                // Autos sobre Calle Maestro López desde la Rotonda
                const lenML = edges.ml_north_from_rot.length;
                for (let k = 0; k < 9; k++) {
                    const useML2 = (ori === '3-1' && k % 2 === 1);
                    const streetId = useML2 ? 'ml_north_from_rot_L2' : 'ml_north_from_rot';
                    const targetIn = useML2 ? 'ml2_in_from_rot' : 'ml1_in_from_rot';
                    const rank = ori === '3-1' ? Math.floor(k / 2) : k;
                    const sPos = (lenML - 1.5) - rank * (CAR_LENGTH + MIN_GAP + 0.55);
                    if (sPos >= 0.2) {
                        spawnAgent('UTN_IN_DESDE_OESTE_A_ML', {
                            customRoute: [streetId, targetIn, postML(targetIn), 'ml_frontal_tail'],
                            sOffset: sPos,
                            initialSpeed: 1.0,
                            directPlace: true
                        });
                    }
                }

                // Auto saliendo de la Rotonda rumbo a Maestro López (provoca el Gridlock real en 2-2!)
                spawnAgent('UTN_IN_DESDE_OESTE_A_ML', {
                    customRoute: ['ring_creIn_mlOut', 'ml_north_from_rot', 'ml1_in_from_rot', 'ml_inside_to_frontal', 'ml_frontal_tail'],
                    sOffset: 1.0,
                    initialSpeed: 3.5,
                    directPlace: true
                });
            }

            // Autos sobre el acceso CR-2 (Av. Cruz Roja — siempre habilitado como entrada)
            const crLoopS = edges.cr2_in_from_east.stopOffset || 22;
            const cantCR = ori === '1-3' ? 5 : 3;
            for (let k = 0; k < cantCR; k++) {
                const sPos = crLoopS - k * (CAR_LENGTH + MIN_GAP + 0.6);
                if (sPos > 1) {
                    spawnAgent('UTN_IN_DESDE_ESTE_A_CR2', {
                        customRoute: ['cr2_in_from_east', 'cr_inside_to_este'],
                        sOffset: sPos,
                        initialSpeed: 1.0,
                        directPlace: true
                    });
                }
            }

            spawnAgent('PASANTE_OESTE_A_ESTE', {
                customRoute: ['ring_crwIn_creOut', 'cre_east_1', 'cre_east_2'],
                sOffset: 4.0,
                initialSpeed: 4.5,
                directPlace: true
            });

            // Ráfaga continua (construirRuta adapta automáticamente cada ítem según 2-2 / 3-1 / 1-3)
            encolarRafaga([
                { ruta: 'PASANTE_ESTE_A_OESTE' },
                { ruta: 'UTN_IN_DESDE_OESTE_A_ML' },
                { ruta: 'PASANTE_NORTE_A_OESTE' },
                { ruta: 'UTN_IN_DESDE_ESTE_A_CR2' },
                { ruta: 'PASANTE_OESTE_A_ESTE' },
                { ruta: 'UTN_IN_DESDE_CR_ESTE_A_ML' },
                { ruta: 'UTN_OUT_CR1' },
                { ruta: 'UTN_IN_DESDE_ESTE_A_CR2' },
                { ruta: 'PASANTE_NORTE_A_ESTE' },
                { ruta: 'UTN_IN_DESDE_OESTE_A_ML' }
            ], 0.50);
        } else {
            // Hora Pico Egreso: oleada saliendo de todas las playas internas hacia ML y CR-1 + tráfico en rotonda
            encolarRafaga([
                { ruta: 'UTN_OUT_ML' },
                { ruta: 'UTN_OUT_CR1' },
                { ruta: 'UTN_OUT_ML' },
                { ruta: 'PASANTE_OESTE_A_ESTE' },
                { ruta: 'UTN_OUT_CR1' },
                { ruta: 'UTN_OUT_ML' },
                { ruta: 'PASANTE_NORTE_A_OESTE' },
                { ruta: 'UTN_OUT_CR1' },
                { ruta: 'UTN_OUT_ML' },
                { ruta: 'UTN_OUT_CR1' },
                { ruta: 'PASANTE_ESTE_A_NORTE' },
                { ruta: 'UTN_OUT_ML' },
                { ruta: 'UTN_OUT_CR1' },
                { ruta: 'UTN_OUT_ML' },
                { ruta: 'UTN_OUT_CR1' },
                { ruta: 'PASANTE_OESTE_A_NORTE' }
            ], 0.52);
        }
        notificarMetricas();
    }

    function inyectarBatch(n = 4) {
        const ori = getOrientacion();
        const batch = [];
        for (let i = 0; i < n; i++) {
            if (ori === '1-3') {
                batch.push({ ruta: i % 2 === 0 ? 'UTN_OUT_ML' : 'UTN_OUT_CR1' });
            } else {
                const picks = ['UTN_IN_DESDE_OESTE_A_ML', 'UTN_IN_DESDE_ESTE_A_CR2', 'UTN_IN_DESDE_CR_ESTE_A_ML', 'UTN_IN_DESDE_NORTE_A_ML'];
                batch.push({ ruta: picks[i % picks.length] });
            }
        }
        batch.push({ ruta: 'PASANTE_OESTE_A_ESTE' });
        batch.push({ ruta: 'PASANTE_NORTE_A_OESTE' });
        encolarRafaga(batch, 0.45);
    }

    function update(dt) {
        if (simPaused && manualStepCredit <= 0) return;

        let effectiveDt = dt;
        if (simPaused && manualStepCredit > 0) {
            effectiveDt = Math.min(dt, manualStepCredit);
            manualStepCredit -= effectiveDt;
        }

        // Procesar cola de ráfagas (spawning escalonado realista sin encimar vehículos)
        if (colaSpawnPendiente.length > 0) {
            pendingSpawnTimer -= effectiveDt;
            if (pendingSpawnTimer <= 0) {
                const nextItem = colaSpawnPendiente[0];
                const spawned = spawnAgent(nextItem.ruta);
                if (spawned) {
                    colaSpawnPendiente.shift();
                    pendingSpawnTimer = nextItem.delay;
                } else if (spawned === false) {
                    // Sin plaza para entrar o sin auto estacionado para salir: se descarta
                    colaSpawnPendiente.shift();
                    pendingSpawnTimer = 0.05;
                } else {
                    // Si la arteria de origen está llena hasta el borde, reintenta en 0.4s (o rota al final)
                    colaSpawnPendiente.push(colaSpawnPendiente.shift());
                    pendingSpawnTimer = 0.35;
                }
            }
        }

        stepFisicaGTA(effectiveDt);
        notificarOcupacionSiCambio();

        metricTimer += effectiveDt;
        if (metricTimer >= 0.25) {
            metricTimer = 0;
            notificarMetricas();
        }
    }

    function togglePausa() {
        simPaused = !simPaused;
        manualStepCredit = 0;
        return simPaused;
    }

    function avanzarPasoManual() {
        simPaused = true;
        manualStepCredit = 1.1; // Avanza ~1.1 segundos de física continua por clic
    }

    function elegirAutoParaSeguir(actual = null) {
        if (agents.length === 0) return null;
        // Priorizar autos UTN o autos cercanos a la rotonda
        const candidatos = agents.filter(a => a.esUTN || a.edge.isRing || a.edge.id.includes('rot'));
        const pool = candidatos.length > 0 ? candidatos : agents;
        if (!actual) return pool[0];
        const idx = pool.indexOf(actual);
        return pool[(idx + 1) % pool.length];
    }

    // Sembrar tráfico inicial y notificar métricas en el próximo microtask (evita TDZ en el caller)
    spawnAgent('PASANTE_OESTE_A_ESTE', { sOffset: 22 });
    spawnAgent('PASANTE_ESTE_A_OESTE', { sOffset: 45 });
    spawnAgent('PASANTE_NORTE_A_OESTE', { sOffset: 35 });
    spawnAgent('PASANTE_OESTE_A_NORTE', { sOffset: 8 });
    spawnAgent('UTN_IN_DESDE_OESTE_A_ML', { sOffset: 2 });
    spawnAgent('UTN_IN_DESDE_ESTE_A_CR2', { sOffset: 15 });
    queueMicrotask(() => notificarMetricas());

    return {
        grupoAutosGTA,
        agents,
        update,
        lanzarHoraPico,
        inyectarBatch,
        reevaluarOrientacionEnVivo,
        togglePausa,
        avanzarPasoManual,
        isPaused: () => simPaused,
        obtenerMetricas,
        elegirAutoParaSeguir,
        contarOcupacion,
        estadoDePlazas,
        ajustarSector,
        grupoFlota
    };
}
