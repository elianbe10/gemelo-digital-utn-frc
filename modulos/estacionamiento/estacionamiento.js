import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { construirEntornoCampus, uvAMundo, ROTONDA_CRUZ_ROJA_ML } from '../../core/js/entorno.js?v=16';
import { crearMotorTraficoGTA } from './trafico_gta.js?v=16';

// ============================================================================
// TEMAS VISUALES (Manual de Identidad Visual UTN FRC)
// ============================================================================
const TEMAS = {
    oscuro: {
        fondo: 0x16213f,
        hemiCielo: 0xdfe9ff,
        hemiSuelo: 0x3a4560,
        hemiInt: 1.05,
        solInt: 1.55,
        suelo: 0x2c4a45,
        vereda: 0x55607a,
        calle: 0x262e42,
        copa: 0x2f7d5b,
        possettoPared: 0x3a5278,
        possettoTecho: 0x2a3d5c,
        possettoBorde: 0x67a7e8
    },
    claro: {
        fondo: 0xe7eef8,
        hemiCielo: 0xffffff,
        hemiSuelo: 0x8e9bb5,
        hemiInt: 1.15,
        solInt: 1.40,
        suelo: 0xa9cda0,
        vereda: 0xd3d8e2,
        calle: 0x8d95a6,
        copa: 0x4e9e5f,
        possettoPared: 0xdbe5f4,
        possettoTecho: 0xb7c6de,
        possettoBorde: 0x1538b8
    }
};

let nombreTema = 'oscuro';
try {
    if (localStorage.getItem('visor-tema') === 'claro') nombreTema = 'claro';
} catch (e) { /* */ }
let temaActual = TEMAS[nombreTema];

// ============================================================================
// ESCENA, CÁMARA Y RENDERER
// ============================================================================
const contenedor = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(temaActual.fondo);
scene.fog = new THREE.FogExp2(temaActual.fondo, 0.0014);

const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
contenedor.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1.0, 1400);
camera.position.set(128, 142, 75);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.screenSpacePanning = false;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minDistance = 6;
controls.maxDistance = 420;
controls.target.set(15, 0, -95);
controls.update();

// Zoom gradual y suave con la ruedita (evita el salto brusco nativo de OrbitControls en Three r160)
// Cada escalón de rueda acerca/aleja ~5.5 % con interpolación continua y acerca suavemente hacia el cursor
let distObjetivo = null;
let targetObjetivo = null;
const _rayoZoom = new THREE.Raycaster();
const _mouseZoom = new THREE.Vector2();
const _planoSuelo = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _puntoSuelo = new THREE.Vector3();

function aplicarPasoZoom(factor, clientX = null, clientY = null) {
    camAnim = null;
    const dActual = camera.position.distanceTo(controls.target);
    const baseD = distObjetivo ?? dActual;
    distObjetivo = THREE.MathUtils.clamp(baseD * factor, controls.minDistance, controls.maxDistance);

    // Si estamos acercando con el puntero sobre el lienzo, desplazamos suavemente el centro hacia el cursor
    if (factor < 1 && clientX !== null && clientY !== null) {
        const rect = renderer.domElement.getBoundingClientRect();
        _mouseZoom.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        _mouseZoom.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        _rayoZoom.setFromCamera(_mouseZoom, camera);
        if (_rayoZoom.ray.intersectPlane(_planoSuelo, _puntoSuelo)) {
            if (Math.abs(_puntoSuelo.x) < 260 && Math.abs(_puntoSuelo.z) < 260) {
                const baseT = targetObjetivo ? targetObjetivo.clone() : controls.target.clone();
                const peso = Math.min(0.12, (1 - factor) * 0.75);
                baseT.x += (_puntoSuelo.x - baseT.x) * peso;
                baseT.z += (_puntoSuelo.z - baseT.z) * peso;
                baseT.y = THREE.MathUtils.clamp(baseT.y, 0, 15);
                targetObjetivo = baseT;
            }
        }
    }
}

renderer.domElement.addEventListener('wheel', (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    // Normalizamos deltaY (1 escalón de rueda ≈ 100..120 px en Windows -> lo acotamos a ±65 para pasos finos de ~5.3 %)
    const rawDy = e.deltaMode === 1 ? e.deltaY * 25 : (e.deltaMode === 2 ? e.deltaY * 100 : e.deltaY);
    const dy = THREE.MathUtils.clamp(rawDy, -65, 65);
    const factor = Math.exp(dy * 0.00082);
    aplicarPasoZoom(factor, e.clientX, e.clientY);
}, { capture: true, passive: false });

controls.addEventListener('start', () => {
    camAnim = null;
    distObjetivo = null;
    targetObjetivo = null;
    if (autoSeguidoGTA) detenerChaseCam();
});
controls.addEventListener('change', () => {
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -230, 230);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -240, 200);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 25);
});

const luzHemi = new THREE.HemisphereLight(temaActual.hemiCielo, temaActual.hemiSuelo, temaActual.hemiInt);
scene.add(luzHemi);

const sol = new THREE.DirectionalLight(0xffffff, temaActual.solInt);
sol.position.set(95, 165, 55);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
sol.shadow.camera.left = -240;
sol.shadow.camera.right = 240;
sol.shadow.camera.top = 240;
sol.shadow.camera.bottom = -240;
sol.shadow.camera.near = 10;
sol.shadow.camera.far = 480;
sol.shadow.bias = -0.0005;
scene.add(sol);

// ============================================================================
// ENTORNO CAMPUS + CALCO OFICIAL CAD 1:1 (PLANIMETIRA.pdf) + POSSETTO
// ============================================================================
const entorno = new THREE.Group();
entorno.name = 'entorno';
scene.add(entorno);
construirEntornoCampus({ entorno, getTemaActual: () => temaActual, incluirAutosDecorativos: false });

let mallaCalcoCAD = null;
{
    const uTL = 198 + (0 - 875) * 3.03347;
    const vTL = 1576 + (0 - 1536) * 3.03347;
    const uTR = 198 + (2448 - 875) * 3.03347;
    const vTR = vTL;
    const uBL = uTL;
    const vBL = 1576 + (3168 - 1536) * 3.03347;
    const uBR = uTR;
    const vBR = vBL;

    const pTL = uvAMundo(uTL, vTL);
    const pTR = uvAMundo(uTR, vTR);
    const pBL = uvAMundo(uBL, vBL);
    const pBR = uvAMundo(uBR, vBR);

    const yCAD = -0.039;
    const geoCAD = new THREE.BufferGeometry();
    const vertices = new Float32Array([
        pTL.x, yCAD, pTL.z,
        pBL.x, yCAD, pBL.z,
        pTR.x, yCAD, pTR.z,
        pTR.x, yCAD, pTR.z,
        pBL.x, yCAD, pBL.z,
        pBR.x, yCAD, pBR.z
    ]);
    const uvs = new Float32Array([0, 1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 0]);
    geoCAD.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geoCAD.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geoCAD.computeVertexNormals();

    const texCAD = new THREE.TextureLoader().load('planos/planimetria_campus.png');
    texCAD.colorSpace = THREE.SRGBColorSpace;
    texCAD.anisotropy = 8;

    mallaCalcoCAD = new THREE.Mesh(
        geoCAD,
        new THREE.MeshBasicMaterial({ map: texCAD, transparent: true, opacity: 0.44, depthWrite: false })
    );
    mallaCalcoCAD.renderOrder = 1;
    scene.add(mallaCalcoCAD);
}

// Volumen arquitectónico del Edificio Ing. Possetto
const grupoPossetto = new THREE.Group();
scene.add(grupoPossetto);
const matPossettoPared = new THREE.MeshStandardMaterial({ color: temaActual.possettoPared, roughness: 0.72, metalness: 0.08 });
const matPossettoTecho = new THREE.MeshStandardMaterial({ color: temaActual.possettoTecho, roughness: 0.8 });
const matPossettoBorde = new THREE.LineBasicMaterial({ color: temaActual.possettoBorde, transparent: true, opacity: 0.85 });

{
    const huecoXZ = [
        [-14.15, -10.75],
        [  6.45, -10.75],
        [  6.45,   0.25],
        [ 14.05,   0.25],
        [ 14.05,   9.30],
        [-14.15,   9.30]
    ];
    const pts = huecoXZ.map(([x, z]) => new THREE.Vector2(x, -z));
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const shPos = new THREE.Shape(pts);
    const geoPos = new THREE.ExtrudeGeometry(shPos, { depth: 15.6, bevelEnabled: false });
    const meshPos = new THREE.Mesh(geoPos, [matPossettoTecho, matPossettoPared]);
    meshPos.rotation.x = -Math.PI / 2;
    meshPos.position.y = -0.04;
    meshPos.castShadow = true;
    meshPos.receiveShadow = true;
    grupoPossetto.add(meshPos);

    const edgesPos = new THREE.EdgesGeometry(geoPos, 25);
    const linePos = new THREE.LineSegments(edgesPos, matPossettoBorde);
    linePos.rotation.x = -Math.PI / 2;
    linePos.position.y = -0.04;
    grupoPossetto.add(linePos);
}

// ============================================================================
// CARGA DE DATASET (730 PLAZAS, 2 GARITAS, 4 CARRILES REVERSIBLES, 8 CÁMARAS)
// ============================================================================
const dataset = await (await fetch('modulos/estacionamiento/datos/datos_estacionamiento.json?t=' + Date.now())).json();
const SECTORES = dataset.sectores;
const PLAZAS = dataset.plazas;
const GARITAS = dataset.garitas;
const VIAS = dataset.vias_circulacion;

const estadoSectores = {};
for (const s of SECTORES) {
    estadoSectores[s.id] = {
        ...s,
        plazas: PLAZAS.filter(p => p.sector === s.id),
        ocupacionPct: 60.5, // ~442 / 730 como en el simulador de JC
        ocupadasCount: 0
    };
}

let mostrarConosCamaras = true;
let tiempoSim = 0;

// ============================================================================
// DEMARCACIÓN CAD DE LAS 730 PLAZAS CONTIGUAS (InstancedMesh: 60 FPS)
// ============================================================================
const yPavimento = -0.036;
const grupoEstacionamiento = new THREE.Group();
scene.add(grupoEstacionamiento);

const totalLineas = PLAZAS.length * 3;
const geoLinea = new THREE.BoxGeometry(1, 0.012, 1);
const matLinea = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
const instLineas = new THREE.InstancedMesh(geoLinea, matLinea, totalLineas);

const geoPlaca = new THREE.PlaneGeometry(1, 1);
geoPlaca.rotateX(-Math.PI / 2);
const matPlaca = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.44,
    depthWrite: false
});
const instPlacas = new THREE.InstancedMesh(geoPlaca, matPlaca, PLAZAS.length);
instPlacas.renderOrder = 2;

const geoChasis = new THREE.BoxGeometry(1, 0.72, 1);
const matChasis = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.25 });
const instAutosChasis = new THREE.InstancedMesh(geoChasis, matChasis, PLAZAS.length);
instAutosChasis.castShadow = true;
instAutosChasis.receiveShadow = true;

const geoCabina = new THREE.BoxGeometry(1, 0.54, 1);
const matCabina = new THREE.MeshStandardMaterial({ color: 0x162032, roughness: 0.22, metalness: 0.55 });
const instAutosCabina = new THREE.InstancedMesh(geoCabina, matCabina, PLAZAS.length);

const PALETA_AUTOS = [
    new THREE.Color(0xdbe2ef),
    new THREE.Color(0x94a3b8),
    new THREE.Color(0x334155),
    new THREE.Color(0x2563eb),
    new THREE.Color(0xdc2626),
    new THREE.Color(0x0f766e),
    new THREE.Color(0xeab308)
];

const ordenLlenadoPorSector = {};
for (const s of SECTORES) {
    const lista = estadoSectores[s.id].plazas.map((_, i) => i);
    for (let i = lista.length - 1; i > 0; i--) {
        const j = (i * 37 + s.id.length * 13) % (i + 1);
        [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    ordenLlenadoPorSector[s.id] = lista;
}

{
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const anchoTrazo = 0.09;

    let idxLinea = 0;
    PLAZAS.forEach((p, idx) => {
        const { x, z, rot, ancho, largo } = p;
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);
        const aMundo = (lx, lz) => ({
            wx: x + lx * cos + lz * sin,
            wz: z - lx * sin + lz * cos
        });

        e.set(0, rot, 0);
        q.setFromEuler(e);

        const l1 = aMundo(0, -ancho / 2);
        pos.set(l1.wx, yPavimento + 0.005, l1.wz);
        scl.set(largo, 1, anchoTrazo);
        m4.compose(pos, q, scl);
        instLineas.setMatrixAt(idxLinea++, m4);

        const l2 = aMundo(0, ancho / 2);
        pos.set(l2.wx, yPavimento + 0.005, l2.wz);
        m4.compose(pos, q, scl);
        instLineas.setMatrixAt(idxLinea++, m4);

        const lt = aMundo(-largo / 2, 0);
        pos.set(lt.wx, yPavimento + 0.005, lt.wz);
        scl.set(anchoTrazo, 1, ancho + anchoTrazo);
        m4.compose(pos, q, scl);
        instLineas.setMatrixAt(idxLinea++, m4);

        pos.set(x, yPavimento + 0.008, z);
        scl.set(largo * 0.80, 1, ancho * 0.74);
        m4.compose(pos, q, scl);
        instPlacas.setMatrixAt(idx, m4);

        instAutosChasis.setColorAt(idx, PALETA_AUTOS[(idx * 7 + 3) % PALETA_AUTOS.length]);
    });

    instLineas.instanceMatrix.needsUpdate = true;
    instPlacas.instanceMatrix.needsUpdate = true;
    if (instAutosChasis.instanceColor) instAutosChasis.instanceColor.needsUpdate = true;
    grupoEstacionamiento.add(instLineas, instPlacas, instAutosChasis, instAutosCabina);
}

// Tinglados cubiertos (Autos y Motos/Bicis)
{
    const matTinglado = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        transparent: true,
        opacity: 0.36,
        roughness: 0.45,
        metalness: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false
    });
    const crearTingladoUV = (u1, v1, u2, v2, h) => {
        const c1 = uvAMundo(u1, v1), c2 = uvAMundo(u2, v1), c3 = uvAMundo(u2, v2), c4 = uvAMundo(u1, v2);
        const pts = [c1, c2, c3, c4].map(p => new THREE.Vector2(p.x, -p.z));
        if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
        const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), matTinglado);
        m.rotation.x = -Math.PI / 2;
        m.position.y = h;
        m.renderOrder = 3;
        grupoEstacionamiento.add(m);
    };
    crearTingladoUV(-825, 3720, -555, 3880, 3.2);
    crearTingladoUV(-575, 3745, -25, 4150, 3.0);
}

// ============================================================================
// CONSTRUCCIÓN 3D DETALLADA DE LAS 2 GARITAS ALPR (FIGURAS 2 Y 3 DE JC)
// ============================================================================
const grupoGaritas = new THREE.Group();
const grupoConosCamaras = new THREE.Group();
scene.add(grupoGaritas);
scene.add(grupoConosCamaras);

const barrerasAnimadas = {};
const displaysGarita3D = {};
const flashesGarita3D = {};
const loopsMeshes = {};
const camarasALPR3D = [];

function crearEtiquetaSprite(texto, colorBorde, x, y, z, escala = [9.5, 2.5, 1]) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(11, 18, 38, 0.92)';
    ctx.beginPath();
    ctx.roundRect(10, 12, 492, 104, 18);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = colorBorde;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texto, 256, 64);

    const tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.position.set(x, y, z);
    sp.scale.set(...escala);
    sp.renderOrder = 15;
    return sp;
}

function construirGarita3D(garita, esCruzRoja) {
    const [gx, gz] = garita.centro;
    const g = new THREE.Group();
    grupoGaritas.add(g);

    const matCasilla = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 });
    const matTecho = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });
    const matTotem = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.5 });
    const matGabineteBarrera = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.3 });
    const matPluma = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });

    // Cordón/plataforma de la isla central extendida (~9.2 m) para alojar ambos frentes de barreras + cámaras separados ~8.8 m
    const matIslaCordon = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.75 });
    const baseIsla = new THREE.Mesh(new THREE.BoxGeometry(esCruzRoja ? 9.6 : 9.2, 0.24, esCruzRoja ? 1.65 : 1.45), matIslaCordon);
    baseIsla.position.set(gx, 0.12, gz);
    baseIsla.rotation.y = garita.rot;
    baseIsla.receiveShadow = true;
    g.add(baseIsla);

    const isla = new THREE.Mesh(new THREE.BoxGeometry(esCruzRoja ? 4.4 : 4.0, 2.45, esCruzRoja ? 1.45 : 1.25), matCasilla);
    isla.position.set(gx, 1.25, gz);
    isla.rotation.y = garita.rot;
    isla.castShadow = true;
    g.add(isla);

    const techo = new THREE.Mesh(new THREE.BoxGeometry(esCruzRoja ? 6.4 : 5.4, 0.32, esCruzRoja ? 11.4 : 9.8), matTecho);
    techo.position.set(gx, 4.35, gz);
    techo.rotation.y = garita.rot;
    techo.castShadow = true;
    g.add(techo);

    // Halo de despacho sobre la garita (como flash-cr / flash-ml del simulador de JC)
    const geoFlash = new THREE.RingGeometry(4.2, 6.2, 28);
    geoFlash.rotateX(-Math.PI / 2);
    const matFlash = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, side: THREE.DoubleSide });
    const meshFlash = new THREE.Mesh(geoFlash, matFlash);
    meshFlash.position.set(gx, 0.14, gz);
    g.add(meshFlash);
    flashesGarita3D[esCruzRoja ? 'cr' : 'ml'] = { matFlash, timer: 0 };

    // Sin conos de ampliación: los 4 carriles (CR-1, CR-2, ML-1, ML-2) poseen doble barrera
    // (una para el sentido Entrada lado calle y otra para el sentido Salida lado campus)
    const crearBarreraTransversal = (idSubBarrera, uvGabinete, uvPuntaPluma) => {
        const pGab = uvAMundo(uvGabinete[0], uvGabinete[1]);
        const pTip = uvAMundo(uvPuntaPluma[0], uvPuntaPluma[1]);
        const dx = pTip.x - pGab.x;
        const dz = pTip.z - pGab.z;
        const largoPluma = Math.hypot(dx, dz);
        const thetaY = Math.atan2(-dz, dx);

        const gab = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 0.42), matGabineteBarrera);
        gab.position.set(pGab.x, 0.58, pGab.z);
        gab.rotation.y = garita.rot;
        gab.castShadow = true;
        g.add(gab);

        const pivote = new THREE.Group();
        pivote.position.set(pGab.x, 1.02, pGab.z);
        pivote.rotation.y = thetaY;

        // Pluma cebrada blanco/rojo transversal al carril
        const pluma = new THREE.Mesh(new THREE.BoxGeometry(largoPluma, 0.11, 0.09), matPluma);
        pluma.position.set(largoPluma / 2, 0, 0);
        pivote.add(pluma);
        for (let f = 0.22; f < 0.92; f += 0.32) {
            const franja = new THREE.Mesh(
                new THREE.BoxGeometry(largoPluma * 0.14, 0.115, 0.095),
                matGabineteBarrera
            );
            franja.position.set(largoPluma * f, 0, 0);
            pivote.add(franja);
        }

        g.add(pivote);
        barrerasAnimadas[idSubBarrera] = { pivote, angActual: 0, angMeta: 0, timerAbierta: 0, timerDelay: 0 };
    };

    // Creación de cada Cámara Bullet ALPR a la altura de su barrera (~1.18 m), apuntando siempre a la PATENTE DELANTERA
    const crearCamaraALPRFrontal = ({ etiqueta, carrilId, sentido, uvCam, uvTarget, colorHex }) => {
        const pC = uvAMundo(uvCam[0], uvCam[1]);
        const pT = uvAMundo(uvTarget[0], uvTarget[1]);
        const altCam = 1.18; // A la altura de la barrera (1.15 m) para lectura directa de patente frontal

        const poste = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.08, altCam, 8),
            new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 })
        );
        poste.position.set(pC.x, altCam / 2, pC.z);
        grupoConosCamaras.add(poste);

        const pOrig = new THREE.Vector3(pC.x, altCam, pC.z);
        const pDest = new THREE.Vector3(pT.x, 0.44, pT.z); // Altura real de chapa patente delantera del auto

        // Carcasa direccional tipo cámara Bullet ALPR mirando hacia el frente del vehículo que se aproxima
        const cabezalGroup = new THREE.Group();
        cabezalGroup.position.copy(pOrig);
        cabezalGroup.lookAt(pDest);
        const carcasa = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.18, 0.38),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.3 })
        );
        const anilloLED = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12),
            new THREE.MeshBasicMaterial({ color: colorHex })
        );
        anilloLED.rotation.x = Math.PI / 2;
        anilloLED.position.z = 0.20;
        cabezalGroup.add(carcasa, anilloLED);
        grupoConosCamaras.add(cabezalGroup);

        // Haz óptico ALPR apuntando a la patente delantera en el Loop
        const dist = pDest.clone().sub(pOrig).length();
        const geoCono = new THREE.ConeGeometry(0.92, dist, 12, 1, true);
        geoCono.translate(0, -dist / 2, 0);
        geoCono.rotateX(Math.PI / 2);

        const matCono = new THREE.MeshBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: 0.24,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const meshCono = new THREE.Mesh(geoCono, matCono);
        meshCono.position.copy(pOrig);
        meshCono.lookAt(pDest);
        grupoConosCamaras.add(meshCono);

        const lbl = crearEtiquetaSprite(etiqueta, colorHex, pC.x, altCam + 0.95, pC.z, [5.4, 1.32, 1]);
        grupoConosCamaras.add(lbl);

        camarasALPR3D.push({ carrilId, sentido, matCono, anilloLED, lbl });
    };

    // Configuración exacta: 4 carriles × 2 extremos separados ~8.8 m = 8 barreras + 8 cámaras ALPR frontales
    const cfgDobleSentido = esCruzRoja
        ? {
            'CR-1': {
                loopIn: [2775, 4115], loopOut: [2775, 3745],
                barIn:  [[2817, 4025], [2753, 4025]],
                barOut: [[2817, 3835], [2753, 3835]],
                camIn:  { etiqueta: 'C1 · CR-1 IN (Frente)',  uvCam: [2810, 4025], color: '#22c55e' },
                camOut: { etiqueta: 'C2 · CR-1 OUT (Frente)', uvCam: [2810, 3835], color: '#ef4444' }
            },
            'CR-2': {
                loopIn: [2895, 4115], loopOut: [2895, 3745],
                barIn:  [[2853, 4025], [2917, 4025]],
                barOut: [[2853, 3835], [2917, 3835]],
                camIn:  { etiqueta: 'C3 · CR-2 IN (Frente)',  uvCam: [2860, 4025], color: '#22c55e' },
                camOut: { etiqueta: 'C4 · CR-2 OUT (Frente)', uvCam: [2860, 3835], color: '#ef4444' }
            }
        }
        : {
            'ML-1': {
                loopIn: [-450, 3110], loopOut: [-90, 3110],
                barIn:  [[-360, 3076], [-360, 3138]],
                barOut: [[-180, 3076], [-180, 3138]],
                camIn:  { etiqueta: 'C5 · ML-1 IN (Frente)',  uvCam: [-360, 3084], color: '#22c55e' },
                camOut: { etiqueta: 'C6 · ML-1 OUT (Frente)', uvCam: [-180, 3084], color: '#ef4444' }
            },
            'ML-2': {
                loopIn: [-450, 3005], loopOut: [-90, 3005],
                barIn:  [[-360, 3044], [-360, 2982]],
                barOut: [[-180, 3044], [-180, 2982]],
                camIn:  { etiqueta: 'C7 · ML-2 IN (Frente)',  uvCam: [-360, 3036], color: '#22c55e' },
                camOut: { etiqueta: 'C8 · ML-2 OUT (Frente)', uvCam: [-180, 3036], color: '#ef4444' }
            }
        };

    for (const carril of garita.carriles) {
        const cfg = cfgDobleSentido[carril.id];
        const matLoop = new THREE.MeshBasicMaterial({
            color: carril.rol_2_2 === 'IN' ? 0x22c55e : 0xef4444,
            transparent: true,
            opacity: 0.30,
            side: THREE.DoubleSide
        });

        // Dos loops inductivos por carril (lado Calle IN y lado Campus OUT)
        for (const [sufijo, uvL] of [['IN', cfg.loopIn], ['OUT', cfg.loopOut]]) {
            const pL = uvAMundo(uvL[0], uvL[1]);
            const loopGroup = new THREE.Group();
            loopGroup.position.set(pL.x, 0.03, pL.z);
            loopGroup.rotation.y = garita.rot;
            const geoLoopFill = new THREE.PlaneGeometry(2.4, 2.0);
            geoLoopFill.rotateX(-Math.PI / 2);
            loopGroup.add(new THREE.Mesh(geoLoopFill, matLoop));
            if (sufijo === carril.rol_2_2) {
                loopGroup.add(crearEtiquetaSprite(`LOOP · ${carril.id}`, '#38bdf8', 0, 0.78, 0, [3.8, 0.95, 1]));
            }
            g.add(loopGroup);
        }
        loopsMeshes[carril.id] = { matLoop };

        // Dos barreras transversales separadas ~8.8 m (sentido Entrada IN y sentido Salida OUT)
        crearBarreraTransversal(`${carril.id}_IN`, cfg.barIn[0], cfg.barIn[1]);
        crearBarreraTransversal(`${carril.id}_OUT`, cfg.barOut[0], cfg.barOut[1]);

        // Dos cámaras ALPR por carril (a la altura de cada barrera, mirando hacia afuera a la patente delantera)
        crearCamaraALPRFrontal({
            etiqueta: cfg.camIn.etiqueta,
            carrilId: carril.id,
            sentido: 'IN',
            uvCam: cfg.camIn.uvCam,
            uvTarget: cfg.loopIn,
            colorHex: cfg.camIn.color
        });
        crearCamaraALPRFrontal({
            etiqueta: cfg.camOut.etiqueta,
            carrilId: carril.id,
            sentido: 'OUT',
            uvCam: cfg.camOut.uvCam,
            uvTarget: cfg.loopOut,
            colorHex: cfg.camOut.color
        });

        if (carril.totem) {
            const [tx, tz] = carril.totem;
            const totemMesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.45, 0.48), matTotem);
            totemMesh.position.set(tx, 0.73, tz);
            g.add(totemMesh);
        }
    }

    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 220;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.position.set(gx, 9.2, gz);
    sp.scale.set(22, 6.7, 1);
    sp.renderOrder = 20;
    g.add(sp);

    displaysGarita3D[esCruzRoja ? 'cr' : 'ml'] = {
        actualizar: (tituloGarita, estadoCarriles, l1, l2, colorBorde) => {
            ctx.fillStyle = 'rgba(7, 12, 24, 0.94)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.lineWidth = 7;
            ctx.strokeStyle = colorBorde;
            ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

            ctx.fillStyle = '#94a3b8';
            ctx.font = 'bold 21px "Barlow", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(tituloGarita.toUpperCase(), 360, 34);

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 25px "JetBrains Mono", monospace';
            ctx.fillText(estadoCarriles, 360, 82);

            ctx.fillStyle = colorBorde;
            ctx.font = 'bold 28px "JetBrains Mono", monospace';
            ctx.fillText(l1, 360, 138);

            ctx.fillStyle = '#e2e8f0';
            ctx.font = 'bold 23px "JetBrains Mono", monospace';
            ctx.fillText(l2, 360, 186);
            tex.needsUpdate = true;
        }
    };
}

construirGarita3D(GARITAS.garita_cruz_roja, true);
construirGarita3D(GARITAS.garita_maestro_lopez, false);

// ============================================================================
// ETIQUETAS 3D DINÁMICAS DE LAS 4 PLAYAS (730 PLAZAS)
// ============================================================================
const etiquetasSector = {};
const centrosSectores = {};

for (const sector of SECTORES) {
    let sx = 0, sz = 0;
    for (const [px, pz] of sector.poligono) {
        sx += px;
        sz += pz;
    }
    const cx = sx / sector.poligono.length;
    const cz = sz / sector.poligono.length;
    centrosSectores[sector.id] = { x: cx, z: cz };

    const canvas = document.createElement('canvas');
    canvas.width = 560;
    canvas.height = 148;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.position.set(cx, 12.0, cz);
    sp.scale.set(23, 6.1, 1);
    sp.renderOrder = 10;
    grupoEstacionamiento.add(sp);

    etiquetasSector[sector.id] = {
        sp,
        actualizar: (ocupadas, total, pct) => {
            const libres = total - ocupadas;
            const borde = pct >= 95 ? '#ef4444' : (pct >= 80 ? '#f59e0b' : '#22c55e');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = 'rgba(14, 22, 48, 0.90)';
            ctx.beginPath();
            ctx.roundRect(10, 10, 540, 128, 20);
            ctx.fill();
            ctx.lineWidth = 5;
            ctx.strokeStyle = borde;
            ctx.stroke();

            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 25px "Barlow", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(sector.nombre.split(' - ')[0].toUpperCase(), 280, 44);

            ctx.fillStyle = borde;
            ctx.font = 'bold 30px "JetBrains Mono", monospace';
            ctx.fillText(`${ocupadas}/${total} (${pct}%) · ${libres} LIBRES`, 280, 96);
            tex.needsUpdate = true;
        }
    };
}

// ============================================================================
// ESTADO GENERAL Y ACTUALIZACIÓN DE LAS 730 PLAZAS
// ============================================================================
let currentOrientation = '2-2';
let occupied = 442;
const TOTAL_SPOTS = 730;
let autoSeguidoGTA = null;
let motorGTA = null;
let ultMetricasGTA = {
    mlCount: 0,
    crCount: 0,
    totalUTNQueue: 0,
    totalActiveCars: 0,
    nivelRotonda: 'fluida',
    autosDetenidosEnAnillo: 0,
    detenidosAccesoRot: 0,
    ciclo: 0
};

// ============================================================================
// ACTUALIZACIÓN DE LAS 730 PLAZAS Y CONTADORES DE FILA (LÓGICA JC)
// ============================================================================
const COLOR_LIBRE = new THREE.Color(0x22c55e);
const COLOR_OCUPADA = new THREE.Color(0xef4444);
const m4Tmp = new THREE.Matrix4();
const qTmp = new THREE.Quaternion();
const eTmp = new THREE.Euler();
const pTmp = new THREE.Vector3();
const sTmp = new THREE.Vector3();

let ledState = {
    cr: { l1: '[CRUZ ROJA LISTA]', l2: 'ESPERANDO VEHICULO', color: '#34d399' },
    ml: { l1: '[MAESTRO LOPEZ LISTA]', l2: 'ESPERANDO VEHICULO', color: '#34d399' }
};

function actualizarPlazas3D() {
    const pctGlobal = (occupied / TOTAL_SPOTS) * 100;
    const ocupadaGlobal = new Uint8Array(PLAZAS.length);

    let offset = 0;
    for (const s of SECTORES) {
        const st = estadoSectores[s.id];
        if (!st.manualOverride) st.ocupacionPct = pctGlobal;
        const cap = st.plazas.length;
        const nOcup = Math.max(0, Math.min(cap, Math.round((st.ocupacionPct / 100) * cap)));
        st.ocupadasCount = nOcup;

        const orden = ordenLlenadoPorSector[s.id];
        for (let k = 0; k < cap; k++) {
            const plazaIdx = offset + orden[k];
            if (k < nOcup) ocupadaGlobal[plazaIdx] = 1;
        }
        offset += cap;

        const pctReal = Math.round((nOcup / cap) * 100);
        etiquetasSector[s.id].actualizar(nOcup, cap, pctReal);
    }

    for (let i = 0; i < PLAZAS.length; i++) {
        const p = PLAZAS[i];
        if (ocupadaGlobal[i]) {
            const esMoto = p.tipo_vehiculo === 'moto';
            eTmp.set(0, p.rot, 0);
            qTmp.setFromEuler(eTmp);

            pTmp.set(p.x, esMoto ? 0.25 : 0.34, p.z);
            sTmp.set(esMoto ? 1.9 : 3.85, esMoto ? 0.65 : 1.0, esMoto ? 0.65 : 1.72);
            m4Tmp.compose(pTmp, qTmp, sTmp);
            instAutosChasis.setMatrixAt(i, m4Tmp);

            const dxCab = -0.22 * Math.cos(p.rot);
            const dzCab = 0.22 * Math.sin(p.rot);
            pTmp.set(p.x + dxCab, esMoto ? 0.62 : 0.92, p.z + dzCab);
            sTmp.set(esMoto ? 0.75 : 2.05, esMoto ? 0.65 : 1.0, esMoto ? 0.55 : 1.50);
            m4Tmp.compose(pTmp, qTmp, sTmp);
            instAutosCabina.setMatrixAt(i, m4Tmp);

            instPlacas.setColorAt(i, COLOR_OCUPADA);
        } else {
            pTmp.set(0, -100, 0);
            sTmp.set(0.001, 0.001, 0.001);
            m4Tmp.compose(pTmp, qTmp, sTmp);
            instAutosChasis.setMatrixAt(i, m4Tmp);
            instAutosCabina.setMatrixAt(i, m4Tmp);

            instPlacas.setColorAt(i, COLOR_LIBRE);
        }
    }

    instAutosChasis.instanceMatrix.needsUpdate = true;
    instAutosCabina.instanceMatrix.needsUpdate = true;
    if (instPlacas.instanceColor) instPlacas.instanceColor.needsUpdate = true;

    renderizarTarjetasSectores();
}

function renderizarTarjetasSectores() {
    const contBarras = document.getElementById('lista-sectores');
    contBarras.innerHTML = '';
    for (const s of SECTORES) {
        const st = estadoSectores[s.id];
        const cap = st.plazas.length;
        const pct = Math.round((st.ocupadasCount / cap) * 100);
        const color = pct >= 95 ? '#ef4444' : (pct >= 80 ? '#f59e0b' : '#22c55e');
        const lleno = pct >= 98;

        const card = document.createElement('div');
        card.className = 'sector-card';
        card.innerHTML = `
            <div class="sector-top">
                <span style="font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${s.nombre}">${s.nombre.split(' - ')[0]}</span>
                <span class="mono" style="color:${color}; font-weight:700;">${st.ocupadasCount}/${cap} (${pct}%)</span>
            </div>
            <div class="barra-bg"><div class="barra-fill" style="width:${pct}%; background:${color};"></div></div>
            <div class="sector-actions">
                <button class="btn-mini" data-focus="${s.id}">🎯 Enfocar</button>
                <button class="btn-mini" data-toggle-sat="${s.id}">${lleno ? '✅ Liberar 45%' : '⚠️ Saturar 100%'}</button>
            </div>
        `;
        contBarras.appendChild(card);
    }

    contBarras.querySelectorAll('[data-focus]').forEach(btn => {
        btn.addEventListener('click', () => enfocarSector(btn.dataset.focus));
    });
    contBarras.querySelectorAll('[data-toggle-sat]').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.dataset.toggleSat;
            const st = estadoSectores[id];
            st.manualOverride = true;
            st.ocupacionPct = (st.ocupacionPct >= 98) ? 45 : 100;
            actualizarPlazas3D();
        });
    });
}

function updateOccupancy(delta) {
    occupied = Math.max(0, Math.min(TOTAL_SPOTS, occupied + delta));
    const free = TOTAL_SPOTS - occupied;
    document.getElementById('map-occupancy').textContent = `Libres: ${free} · Ocupadas: ${occupied} / ${TOTAL_SPOTS}`;
    actualizarPlazas3D();
}

function actualizarCartelesGaritas3D() {
    const { mlCount, crCount } = ultMetricasGTA;

    const strCarrilesCR = currentOrientation === '2-2'
        ? 'C1: SALIDA | C2: ENTRADA'
        : (currentOrientation === '3-1' ? 'C1: SALIDA ÚNICA | C2: ENTRADA 3' : 'C1: SALIDA 3 | C2: ENTRADA ÚNICA');
    const strCarrilesML = currentOrientation === '2-2'
        ? 'ML-1: ENTRADA | ML-2: SALIDA'
        : (currentOrientation === '3-1' ? 'ML-1: ENTRADA 1 | ML-2: ENTRADA 2' : 'ML-1: SALIDA 1 | ML-2: SALIDA 2');

    displaysGarita3D.cr?.actualizar(
        `GARITA CRUZ ROJA (${currentOrientation}) · COLA: ${crCount}`,
        strCarrilesCR,
        ledState.cr.l1,
        ledState.cr.l2,
        ledState.cr.color
    );
    displaysGarita3D.ml?.actualizar(
        `GARITA MAESTRO LÓPEZ (${currentOrientation}) · COLA: ${mlCount}`,
        strCarrilesML,
        ledState.ml.l1,
        ledState.ml.l2,
        ledState.ml.color
    );
}

// ============================================================================
// MONITOR 3D DE LA ROTONDA + MOTOR DE TRÁFICO AUTÓNOMO ESTILO GTA
// ============================================================================
const estadoRotonda = { nivel: 'fluida' };
let rotondaAnilloMat = null;
let rotondaCartel3D = null;

function crearCartelRotonda3D() {
    const c = document.createElement('canvas');
    c.width = 580;
    c.height = 172;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.position.set(ROTONDA_CRUZ_ROJA_ML.x, 8.2, ROTONDA_CRUZ_ROJA_ML.z);
    sp.scale.set(19.5, 5.8, 1);
    sp.renderOrder = 30;
    scene.add(sp);

    const actualizar = (nivel, trabadosAnillo, trabadosAccesos) => {
        ctx.clearRect(0, 0, c.width, c.height);
        const bg = nivel === 'colapso' ? 'rgba(127, 29, 29, 0.94)' :
                   nivel === 'congestion' ? 'rgba(120, 53, 15, 0.93)' : 'rgba(15, 23, 42, 0.88)';
        const border = nivel === 'colapso' ? '#f87171' :
                       nivel === 'congestion' ? '#fbbf24' : '#34d399';
        const tituloEstado = nivel === 'colapso'
            ? `🚨 GRIDLOCK EN ROTONDA (${trabadosAnillo + trabadosAccesos} autos trabados)`
            : nivel === 'congestion'
                ? '⚠️ CONGESTIÓN Y CEDA EL PASO ACTIVO'
                : '🟢 FLUJO AUTÓNOMO CONTINUO';
        const subEstado = nivel === 'colapso'
            ? 'Spillback M. López bloquea el anillo · Pasá a 3-1 para drenar'
            : nivel === 'congestion'
                ? 'Fila de M. López retrocediendo hacia la salida Norte'
                : 'Entradas y salidas reales en las 3 ramas viales';

        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(8, 8, c.width - 16, c.height - 16, 18);
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = border;
        ctx.stroke();

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 23px "Barlow", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ROTONDA CRUZ ROJA × MAESTRO LÓPEZ', c.width / 2, 48);

        ctx.fillStyle = border;
        ctx.font = '700 25px "Barlow", sans-serif';
        ctx.fillText(tituloEstado, c.width / 2, 95);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 18.5px "Barlow", sans-serif';
        ctx.fillText(subEstado, c.width / 2, 136);
        tex.needsUpdate = true;
    };

    actualizar('fluida', 0, 0);
    return { sprite: sp, actualizar };
}

{
    const geoAnilloRot = new THREE.RingGeometry(
        ROTONDA_CRUZ_ROJA_ML.rInt + 0.35,
        ROTONDA_CRUZ_ROJA_ML.rExt - 0.25,
        40
    );
    geoAnilloRot.rotateX(-Math.PI / 2);
    rotondaAnilloMat = new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.10,
        side: THREE.DoubleSide,
        depthWrite: false
    });
    const mAnilloRot = new THREE.Mesh(geoAnilloRot, rotondaAnilloMat);
    mAnilloRot.position.set(ROTONDA_CRUZ_ROJA_ML.x, 0.08, ROTONDA_CRUZ_ROJA_ML.z);
    scene.add(mAnilloRot);

    rotondaCartel3D = crearCartelRotonda3D();
}

function setLed(node, l1, l2, tone = 'ok') {
    const e1 = document.getElementById(`led-${node}-1`);
    const e2 = document.getElementById(`led-${node}-2`);
    const dot = document.getElementById(`dot-${node}`);
    e1.textContent = l1;
    e2.textContent = l2;
    const cls = tone === 'ok' ? 'led-screen led-ok' : (tone === 'warn' ? 'led-screen led-warn' : 'led-screen led-err');
    e1.className = cls;
    e2.className = cls;
    const hex = tone === 'ok' ? '#10b981' : (tone === 'warn' ? '#f59e0b' : '#f43f5e');
    dot.style.background = hex;
    ledState[node] = { l1, l2, color: hex };
    actualizarCartelesGaritas3D();
}

function addEvent(plate, badgeText, badgeCls, desc) {
    const feed = document.getElementById('event-feed');
    if (feed.querySelector('.italic')) feed.innerHTML = '';
    const row = document.createElement('div');
    row.className = 'feed-row';
    row.innerHTML = `
        <span class="mono" style="font-weight:700;">${plate}</span>
        <span class="badge-ev ${badgeCls}">${badgeText}</span>
        <span style="color:#94a3b8; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${desc}</span>
    `;
    feed.prepend(row);
    if (feed.children.length > 6) feed.removeChild(feed.lastChild);
}

function setTicket(plate, profile, gate, status, statusColor, note, pillText) {
    const paper = document.getElementById('ticket-paper');
    paper.style.opacity = '1';
    paper.classList.remove('ticket-eject');
    void paper.offsetWidth;
    paper.classList.add('ticket-eject');

    document.getElementById('tkt-plate').textContent = plate;
    document.getElementById('tkt-profile').textContent = profile;
    document.getElementById('tkt-gate').textContent = gate;
    const st = document.getElementById('tkt-status');
    st.textContent = status;
    st.style.color = statusColor;
    document.getElementById('tkt-note').textContent = note;
    document.getElementById('ticket-type-pill').textContent = pillText;
}

function setLanePill(pillId, label, isEntry) {
    const el = document.getElementById(pillId);
    if (!el) return;
    el.textContent = label;
    el.className = `lane-pill ${isEntry ? 'lane-in' : 'lane-out'}`;
}

motorGTA = crearMotorTraficoGTA({
    scene,
    uvAMundo,
    rotondaCfg: ROTONDA_CRUZ_ROJA_ML,
    getOrientacion: () => currentOrientation,
    onDespachoGarita: ({ agent, gateId, esIngreso, ciclo }) => {
        const isCR = gateId.startsWith('CR');
        const node = isCR ? 'cr' : 'ml';
        const gateLabel = isCR ? 'Cruz Roja' : 'Maestro López';

        document.getElementById('tick-counter').textContent = `Despacho #${ciclo}`;

        // Abrir en secuencia las 2 barreras del carril (primero la de ataque y enseguida la de salida del pórtico)
        const idAtaque = esIngreso ? `${gateId}_IN` : `${gateId}_OUT`;
        const idSalida = esIngreso ? `${gateId}_OUT` : `${gateId}_IN`;
        if (barrerasAnimadas[idAtaque]) {
            barrerasAnimadas[idAtaque].timerDelay = 0;
            barrerasAnimadas[idAtaque].angMeta = Math.PI / 2.15;
            barrerasAnimadas[idAtaque].timerAbierta = 1.65;
        }
        if (barrerasAnimadas[idSalida]) {
            barrerasAnimadas[idSalida].timerDelay = 0.22;
            barrerasAnimadas[idSalida].timerAbierta = 2.05;
        }
        if (flashesGarita3D[node]) {
            flashesGarita3D[node].matFlash.opacity = 0.85;
            flashesGarita3D[node].timer = 0.45;
        }

        if (agent.profileType === 1) {
            setLed(node, `[${agent.plate}] PAGO OK`, esIngreso ? 'SALDO: $4.500 - PASE' : 'DEBITO -$600 - SALGA', 'ok');
            addEvent(agent.plate, 'CON SALDO', 'bg-saldo', `${gateId} · ${esIngreso ? 'IN' : 'OUT'}`);
            if (esIngreso) {
                setTicket(agent.plate, 'Abonado Solutia', gateLabel, 'CON SALDO', '#059669', 'Paso rápido con débito automático al salir.', 'Con Saldo');
            }
        } else if (agent.profileType === 2) {
            setLed(node, `[${agent.plate}] NO PAGO`, esIngreso ? 'SALDO INSUFICIENTE' : 'QR VALIDADO - SALGA', esIngreso ? 'warn' : 'ok');
            addEvent(agent.plate, 'SIN SALDO', 'bg-sinsaldo', `${gateId} · QR`);
            setTicket(agent.plate, 'Sin Saldo', gateLabel, esIngreso ? 'PENDIENTE QR' : 'PAGADO QR', esIngreso ? '#b45309' : '#059669', 'Ticket QR emitido. Paga por QR / Puesto de pago.', 'Sin Saldo');
        } else {
            setLed(node, `[${agent.plate}] NO ABONADO`, esIngreso ? 'RETIRE TICKET QR' : 'TICKET QR VALIDADO', esIngreso ? 'err' : 'ok');
            addEvent(agent.plate, 'NO ABONADO', 'bg-noabonado', `${gateId} · Ticket`);
            setTicket(agent.plate, 'No Abonado', gateLabel, esIngreso ? 'PENDIENTE TARIFA' : 'PAGADO PUESTO', esIngreso ? '#0369a1' : '#059669', 'Visitante: abona por QR o Puestos de Pago.', 'No Abonado');
        }

        updateOccupancy(esIngreso ? 1 : -1);
    },
    onCambioEstadoColas: (m) => {
        ultMetricasGTA = m;
        document.getElementById('q-badges-top').textContent = `ML: ${m.mlCount} · CR: ${m.crCount}`;
        document.getElementById('map-queue-summary').textContent =
            `Cola UTN: ${m.totalUTNQueue} (ML: ${m.mlCount} · CR: ${m.crCount}) · En red: ${m.totalActiveCars}`;

        estadoRotonda.nivel = m.nivelRotonda;
        if (rotondaAnilloMat) {
            if (m.nivelRotonda === 'colapso') {
                rotondaAnilloMat.color.setHex(0xef4444);
            } else if (m.nivelRotonda === 'congestion') {
                rotondaAnilloMat.color.setHex(0xf59e0b);
                rotondaAnilloMat.opacity = 0.28;
            } else {
                rotondaAnilloMat.color.setHex(0x10b981);
                rotondaAnilloMat.opacity = 0.10;
            }
        }
        rotondaCartel3D?.actualizar(m.nivelRotonda, m.autosDetenidosEnAnillo, m.detenidosAccesoRot);

        const box = document.getElementById('rotonda-status-box');
        const txt = document.getElementById('rotonda-status-txt');
        const sub = document.getElementById('rotonda-status-sub');
        if (box && txt && sub) {
            box.className = `rotonda-box rotonda-${m.nivelRotonda}`;
            if (m.nivelRotonda === 'colapso') {
                txt.textContent = `🚨 ROTONDA EN GRIDLOCK (${m.autosDetenidosEnAnillo + m.detenidosAccesoRot} frenados)`;
                sub.textContent = `La fila sobre Maestro López tapó la salida Norte de la rotonda y trabó el anillo. ¡Cambiá a 3-1!`;
            } else if (m.nivelRotonda === 'congestion') {
                txt.textContent = `⚠️ ROTONDA CONGESTIONADA`;
                sub.textContent = `Ceda el paso activo y cola retrocediendo por M. López hacia la rotonda.`;
            } else {
                txt.textContent = `🟢 ROTONDA FLUIDA (IA GTA)`;
                sub.textContent = `Vehículos entrando, cediendo el paso y saliendo hacia las 3 avenidas.`;
            }
        }

        actualizarCartelesGaritas3D();
        updatePlaybackUI();
    }
});

function setOrientation(mode) {
    currentOrientation = mode;
    document.querySelectorAll('[data-ori]').forEach(b => {
        b.classList.toggle('active', b.dataset.ori === mode);
    });

    if (mode === '2-2') {
        setLanePill('pill-ml1', '▶ ML-1 ENTRADA', true);
        setLanePill('pill-ml2', '◀ ML-2 SALIDA', false);
        setLanePill('pill-cr1', '▼ C1 SALIDA', false);
        setLanePill('pill-cr2', '▲ C2 ENTRADA', true);
        if (loopsMeshes['ML-1']) loopsMeshes['ML-1'].matLoop.color.setHex(0x22c55e);
        if (loopsMeshes['ML-2']) loopsMeshes['ML-2'].matLoop.color.setHex(0xef4444);
        document.getElementById('hud-narrator').textContent =
            'Modo 2-2 (Normal): 1 entrada por garita. En Hora Pico la cola de M. López llena la cuadra y bloquea físicamente el anillo de la Rotonda.';
    } else if (mode === '3-1') {
        setLanePill('pill-ml1', '▶ ML-1 ENTRADA 1', true);
        setLanePill('pill-ml2', '▶ ML-2 ENTRADA 2', true);
        setLanePill('pill-cr1', '▼ C1 SALIDA ÚNICA', false);
        setLanePill('pill-cr2', '▲ C2 ENTRADA 3', true);
        if (loopsMeshes['ML-1']) loopsMeshes['ML-1'].matLoop.color.setHex(0x22c55e);
        if (loopsMeshes['ML-2']) loopsMeshes['ML-2'].matLoop.color.setHex(0x22c55e);
        document.getElementById('hud-narrator').textContent =
            'Modo 3-1 (Pico 08:00): ¡ML-2 habilitado como 2ª entrada! Los autos cambian de carril en vivo, vacían Maestro López y destraban la Rotonda.';
    } else {
        setLanePill('pill-ml1', '◀ ML-1 SALIDA 1', false);
        setLanePill('pill-ml2', '◀ ML-2 SALIDA 2', false);
        setLanePill('pill-cr1', '▼ C1 SALIDA 3', false);
        setLanePill('pill-cr2', '▲ C2 ENTRADA ÚNICA', true);
        if (loopsMeshes['ML-1']) loopsMeshes['ML-1'].matLoop.color.setHex(0xef4444);
        if (loopsMeshes['ML-2']) loopsMeshes['ML-2'].matLoop.color.setHex(0xef4444);
        document.getElementById('hud-narrator').textContent =
            'Modo 1-3 (Egreso): ¡Doble salida en Maestro López (giro obligatorio a derecha hacia el Norte por cordón central) + salida por Cruz Roja!';
    }
    // Resaltar conos de las 4 cámaras ALPR activas según la orientación actual y atenuar las 4 en standby
    const sentidoActivo = {
        'CR-1': 'OUT',
        'CR-2': 'IN',
        'ML-1': mode === '1-3' ? 'OUT' : 'IN',
        'ML-2': mode === '3-1' ? 'IN' : 'OUT'
    };
    for (const cObj of camarasALPR3D) {
        const activa = sentidoActivo[cObj.carrilId] === cObj.sentido;
        cObj.matCono.opacity = activa ? 0.28 : 0.08;
        cObj.lbl.material.opacity = activa ? 1.0 : 0.55;
    }

    motorGTA.reevaluarOrientacionEnVivo(mode);
    actualizarCartelesGaritas3D();
}

function startRushHour(kind) {
    motorGTA.lanzarHoraPico(kind);
    if (kind === 'in') {
        document.getElementById('hud-narrator').textContent =
            'Hora Pico Ingreso lanzada: Mirá la Rotonda (🔄 Rotonda). La fila de M. López bloquea la salida Norte del anillo y genera Gridlock real.';
    } else {
        document.getElementById('hud-narrator').textContent =
            'Hora Pico Egreso lanzada: Flujo masivo saliendo desde las playas internas hacia las barreras ALPR y la Rotonda.';
    }
    updatePlaybackUI();
}

function spawnBatch(n) {
    motorGTA.inyectarBatch(n);
    updatePlaybackUI();
}

function togglePause() {
    motorGTA.togglePausa();
    updatePlaybackUI();
}

function stepTickManual() {
    motorGTA.avanzarPasoManual();
    updatePlaybackUI();
}

function updatePlaybackUI() {
    const isPaused = motorGTA ? motorGTA.isPaused() : false;
    const btnPause = document.getElementById('btn-pause');
    const btnStep = document.getElementById('btn-step');
    const pausePill = document.getElementById('pause-pill');

    btnPause.disabled = false;
    btnStep.disabled = false;
    btnPause.textContent = isPaused ? '▶ Reanudar' : '⏸ Pausar';
    btnPause.style.background = isPaused ? '#059669' : '';
    btnPause.style.color = isPaused ? '#fff' : '';
    pausePill.style.display = isPaused ? 'inline-block' : 'none';
}

function detenerChaseCam() {
    autoSeguidoGTA = null;
    const btnChase = document.getElementById('btn-chase-cam');
    if (btnChase) {
        btnChase.classList.remove('active');
        btnChase.textContent = '🎥 Seguir Auto';
    }
}

function alternarChaseCam(agentEspecifico = null) {
    camAnim = null;
    distObjetivo = null;
    targetObjetivo = null;
    autoSeguidoGTA = agentEspecifico || motorGTA.elegirAutoParaSeguir(autoSeguidoGTA);
    const btnChase = document.getElementById('btn-chase-cam');
    if (btnChase && autoSeguidoGTA) {
        document.querySelectorAll('.btn-zoom').forEach(b => b.classList.remove('active'));
        btnChase.classList.add('active');
        btnChase.textContent = `🎥 ${autoSeguidoGTA.esUTN ? autoSeguidoGTA.plate : 'Urbano #' + autoSeguidoGTA.idNum}`;
    }
}

// ============================================================================
// CÁMARAS RÁPIDAS Y EVENTOS DE INTERFAZ
// ============================================================================
let camAnim = null;
function moverCamara(posDest, targetDest) {
    detenerChaseCam();
    distObjetivo = null;
    targetObjetivo = null;
    camAnim = {
        p0: camera.position.clone(),
        t0: controls.target.clone(),
        p1: new THREE.Vector3(...posDest),
        t1: new THREE.Vector3(...targetDest),
        prog: 0
    };
}

function enfocarSector(id) {
    const c = centrosSectores[id];
    if (!c) return;
    if (id === 'cruz_roja_frontal') moverCamara([95, 78, -22], [c.x, 0, c.z]);
    else if (id === 'cruz_roja_cubierto') moverCamara([148, 42, -5], [c.x, 0, c.z]);
    else if (id === 'este_soro_sueldo') moverCamara([-125, 88, -135], [c.x, 0, c.z]);
    else if (id === 'norte_gallardo_malvinas') moverCamara([-118, 52, 12], [c.x, 0, c.z]);
}

const VISTAS_CAM = {
    campus: () => moverCamara([128, 142, 75], [15, 0, -95]),
    dos_entradas: () => moverCamara([152, 92, -62], [65, 0, -88]),
    garita_cr: () => {
        const [gx, gz] = GARITAS.garita_cruz_roja.centro;
        moverCamara([gx + 26, 26, gz - 28], [gx - 4, 1.5, gz - 6]);
    },
    garita_ml: () => {
        const [gx, gz] = GARITAS.garita_maestro_lopez.centro;
        moverCamara([gx + 28, 26, gz + 26], [gx + 10, 1.5, gz]);
    },
    rotonda: () => {
        const { x: rx, z: rz } = ROTONDA_CRUZ_ROJA_ML;
        moverCamara([rx + 34, 30, rz + 34], [rx - 10, 0.8, rz - 4]);
    },
    frontal: () => enfocarSector('cruz_roja_frontal'),
    este: () => enfocarSector('este_soro_sueldo'),
    norte: () => enfocarSector('norte_gallardo_malvinas'),
    cubierto: () => enfocarSector('cruz_roja_cubierto'),
    cenital: () => moverCamara([15, 275, -94], [15, 0, -95])
};

document.querySelectorAll('[data-cam]').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.btn-zoom').forEach(b => b.classList.remove('active'));
        if (btn.classList.contains('btn-zoom')) btn.classList.add('active');
        VISTAS_CAM[btn.dataset.cam]?.();
    });
});

document.querySelectorAll('[data-ori]').forEach(btn => {
    btn.addEventListener('click', () => setOrientation(btn.dataset.ori));
});

document.getElementById('btn-rush-in').addEventListener('click', () => startRushHour('in'));
document.getElementById('btn-rush-out').addEventListener('click', () => startRushHour('out'));
document.getElementById('btn-batch-4').addEventListener('click', () => spawnBatch(4));
document.getElementById('btn-pause').addEventListener('click', togglePause);
document.getElementById('btn-step').addEventListener('click', stepTickManual);
document.getElementById('btn-chase-cam')?.addEventListener('click', () => alternarChaseCam());

// Modal Vista 2D Original de JC
const modal2d = document.getElementById('modal-2d-jc');
document.getElementById('btn-abrir-2d-jc').addEventListener('click', () => modal2d.classList.add('abierto'));
document.getElementById('btn-cerrar-2d-jc').addEventListener('click', () => modal2d.classList.remove('abierto'));

// Toggle Calco CAD y Conos ALPR
const btnCalco = document.getElementById('btn-toggle-calco');
btnCalco.addEventListener('click', () => {
    if (!mallaCalcoCAD) return;
    mallaCalcoCAD.visible = !mallaCalcoCAD.visible;
    btnCalco.classList.toggle('active', mallaCalcoCAD.visible);
    btnCalco.textContent = mallaCalcoCAD.visible ? '🗺️ Calco CAD: ON' : '🗺️ Calco CAD: OFF';
});

const btnConos = document.getElementById('btn-toggle-conos');
btnConos.addEventListener('click', () => {
    mostrarConosCamaras = !mostrarConosCamaras;
    grupoConosCamaras.visible = mostrarConosCamaras;
    btnConos.classList.toggle('active', mostrarConosCamaras);
    btnConos.textContent = mostrarConosCamaras ? '📹 8 Cám. ALPR: ON' : '📹 8 Cám. ALPR: OFF';
});

// Conmutador de tema
document.getElementById('btn-tema').addEventListener('click', () => {
    nombreTema = (nombreTema === 'oscuro') ? 'claro' : 'oscuro';
    temaActual = TEMAS[nombreTema];
    document.documentElement.classList.toggle('tema-oscuro', nombreTema === 'oscuro');
    try { localStorage.setItem('visor-tema', nombreTema); } catch (e) { /* */ }
    scene.background.setHex(temaActual.fondo);
    scene.fog.color.setHex(temaActual.fondo);
    luzHemi.color.setHex(temaActual.hemiCielo);
    luzHemi.groundColor.setHex(temaActual.hemiSuelo);
    luzHemi.intensity = temaActual.hemiInt;
    sol.intensity = temaActual.solInt;
    matPossettoPared.color.setHex(temaActual.possettoPared);
    matPossettoTecho.color.setHex(temaActual.possettoTecho);
    matPossettoBorde.color.setHex(temaActual.possettoBorde);
    if (typeof window.__colorearEntorno === 'function') window.__colorearEntorno();
});

// Raycasting sobre las 730 plazas
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downXY = { x: 0, y: 0 };
renderer.domElement.addEventListener('pointerdown', e => { downXY = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener('pointerup', e => {
    if (Math.hypot(e.clientX - downXY.x, e.clientY - downXY.y) > 5) return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    // 1) Clic sobre cualquier auto autónomo GTA -> engancha Chase Cam detrás del auto!
    const hitsAutos = raycaster.intersectObjects(motorGTA.grupoAutosGTA.children, true);
    if (hitsAutos.length > 0) {
        let obj = hitsAutos[0].object;
        while (obj && !obj.userData?.agent) obj = obj.parent;
        if (obj?.userData?.agent) {
            alternarChaseCam(obj.userData.agent);
            return;
        }
    }

    // 2) Clic sobre cualquiera de las 730 plazas -> enfoca el sector
    const hits = raycaster.intersectObject(instPlacas, false);
    if (hits.length > 0 && hits[0].instanceId !== undefined) {
        const plaza = PLAZAS[hits[0].instanceId];
        if (plaza) enfocarSector(plaza.sector);
    }
});

// Controles de Zoom en UI (Botones − / + y Slider continuo logarítmico) + Teclas + / -
const btnZoomIn = document.getElementById('btn-zoom-in');
const btnZoomOut = document.getElementById('btn-zoom-out');
const rngZoom = document.getElementById('rng-zoom');

function distanciaASlider(d) {
    const ratio = Math.log(THREE.MathUtils.clamp(d, controls.minDistance, controls.maxDistance) / controls.minDistance) /
                  Math.log(controls.maxDistance / controls.minDistance);
    return Math.round((1 - ratio) * 100);
}

function sliderADistancia(val) {
    const t = 1 - THREE.MathUtils.clamp(Number(val) / 100, 0, 1);
    return controls.minDistance * Math.pow(controls.maxDistance / controls.minDistance, t);
}

if (btnZoomIn) {
    btnZoomIn.addEventListener('click', () => aplicarPasoZoom(0.84));
}
if (btnZoomOut) {
    btnZoomOut.addEventListener('click', () => aplicarPasoZoom(1.19));
}
if (rngZoom) {
    rngZoom.addEventListener('input', () => {
        camAnim = null;
        distObjetivo = sliderADistancia(rngZoom.value);
    });
}
window.addEventListener('keydown', (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName || '')) return;
    if (e.key === '+' || e.key === '=') aplicarPasoZoom(0.88);
    else if (e.key === '-' || e.key === '_') aplicarPasoZoom(1.14);
});

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// ============================================================================
// INICIALIZACIÓN Y BUCLE DE ANIMACIÓN (60 FPS)
// ============================================================================
updateOccupancy(0);
setOrientation('2-2');

let ultTiempo = performance.now();
function animate(ahora) {
    requestAnimationFrame(animate);
    // dtReal: tiempo real del frame (tope 0.25 s para no saltar al volver de otra pestaña).
    // dt: paso acotado a 0.05 s para cámara/animaciones. El tráfico se integra en sub-pasos de dt
    // para que a FPS bajos (< 20) la simulación no corra más lenta que el reloj real.
    const dtReal = Math.min(0.25, Math.max(0, (ahora - ultTiempo) / 1000));
    const dt = Math.min(0.05, dtReal);
    ultTiempo = ahora;
    tiempoSim += dt;

    if (camAnim) {
        camAnim.prog = Math.min(1, camAnim.prog + dt * 2.2);
        const s = camAnim.prog * camAnim.prog * (3 - 2 * camAnim.prog);
        camera.position.lerpVectors(camAnim.p0, camAnim.p1, s);
        controls.target.lerpVectors(camAnim.t0, camAnim.t1, s);
        if (camAnim.prog >= 1) camAnim = null;
    } else if (distObjetivo !== null || targetObjetivo !== null) {
        // Interpolación suave de zoom con la ruedita / slider sin saltos bruscos
        const kZoom = 1 - Math.exp(-dt * 14);
        const dir = camera.position.clone().sub(controls.target);
        const dActual = dir.length();

        if (targetObjetivo !== null) {
            controls.target.lerp(targetObjetivo, kZoom);
            if (controls.target.distanceTo(targetObjetivo) < 0.05) {
                controls.target.copy(targetObjetivo);
                targetObjetivo = null;
            }
        }

        let dNueva = dActual;
        if (distObjetivo !== null) {
            dNueva = dActual + (distObjetivo - dActual) * kZoom;
            if (Math.abs(distObjetivo - dNueva) < 0.05) {
                dNueva = distObjetivo;
                distObjetivo = null;
            }
        }

        if (dir.lengthSq() > 1e-6) {
            camera.position.copy(controls.target).add(dir.setLength(dNueva));
        }
    }

    // Sincronizar slider de zoom con la distancia real de cámara
    if (rngZoom && document.activeElement !== rngZoom) {
        const dCam = camera.position.distanceTo(controls.target);
        rngZoom.value = String(distanciaASlider(dCam));
    }

    // Actualizar motor de tráfico autónomo estilo GTA (IDM, prioridades en rotonda, barreras y spillback)
    for (let resto = dtReal; resto > 1e-6; resto -= 0.05) {
        motorGTA.update(Math.min(0.05, resto));
    }

    // Cámara Persecución estilo GTA (Chase Cam en 3ª persona detrás del vehículo seguido)
    if (autoSeguidoGTA) {
        if (!motorGTA.agents.includes(autoSeguidoGTA)) {
            autoSeguidoGTA = motorGTA.elegirAutoParaSeguir(null);
            if (!autoSeguidoGTA) detenerChaseCam();
        }
        if (autoSeguidoGTA?.visuals?.group) {
            const pCar = autoSeguidoGTA.visuals.group.position;
            const ang = autoSeguidoGTA.heading;
            const fwdX = Math.sin(ang);
            const fwdZ = Math.cos(ang);
            const desPos = new THREE.Vector3(pCar.x - fwdX * 11.5, 4.8, pCar.z - fwdZ * 11.5);
            const desTgt = new THREE.Vector3(pCar.x + fwdX * 9.0, 1.1, pCar.z + fwdZ * 9.0);
            const kChase = 1 - Math.exp(-dt * 6.5);
            camera.position.lerp(desPos, kChase);
            controls.target.lerp(desTgt, kChase);
        }
    }

    if (rotondaAnilloMat && estadoRotonda.nivel === 'colapso') {
        rotondaAnilloMat.opacity = 0.36 + 0.24 * Math.sin(tiempoSim * 6.0);
    }

    // Animar plumas de las 8 barreras (doble sentido en los 4 carriles) y flashes de garita
    for (const idC of Object.keys(barrerasAnimadas)) {
        const b = barrerasAnimadas[idC];
        if (b.timerDelay > 0) {
            b.timerDelay -= dt;
            if (b.timerDelay <= 0) b.angMeta = Math.PI / 2.15;
        } else if (b.timerAbierta > 0) {
            b.timerAbierta -= dt;
            if (b.timerAbierta <= 0) b.angMeta = 0;
        }
        b.angActual += (b.angMeta - b.angActual) * Math.min(1, dt * 9.5);
        b.pivote.rotation.z = b.angActual;
    }

    for (const k of ['cr', 'ml']) {
        const fl = flashesGarita3D[k];
        if (fl && fl.timer > 0) {
            fl.timer -= dt;
            fl.matFlash.opacity = Math.max(0, (fl.timer / 0.45) * 0.85);
        }
    }

    controls.update();
    if (entorno.userData.actualizarCamara) {
        entorno.userData.actualizarCamara(camera, controls.target);
    }
    renderer.render(scene, camera);
}

requestAnimationFrame(animate);
