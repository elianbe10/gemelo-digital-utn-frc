import * as THREE from 'three';

// ============================================================================
// ENTORNO REAL DEL CAMPUS UTN FRC — SECTOR EDIFICIO ING. POSSETTO
// Basado en el relevamiento oficial de Planeamiento Físico (PLANIMETIRA.pdf).
// Calibración métrica:
//   - Esquina Frente-Oeste de Edificio Possetto: (u0 = 882, v0 = 1179) -> (x = -13.79, z = -8.66)
//   - Escala planimétrica en recorte de alta resolución: S = 21.125 px/metro
//   - Base ortonormal en imagen (u, v): e_x = (-0.5710, +0.8209), e_z = (-0.8209, -0.5710)
// ============================================================================

const U0 = 882;
const V0 = 1179;
const X0 = -13.79;
const Z0 = -8.66;
const PX_M = 21.125;
const EX_U = -0.5710, EX_V = 0.8209;
const EZ_U = -0.8209, EZ_V = -0.5710;

/**
 * Convierte coordenadas de píxel (u, v) del recorte calibrado de PLANIMETIRA.pdf
 * a coordenadas reales de escena (x, z) en metros.
 */
export function uvAMundo(u, v) {
    const du = u - U0;
    const dv = v - V0;
    return {
        x: X0 + (du * EX_U + dv * EX_V) / PX_M,
        z: Z0 + (du * EZ_U + dv * EZ_V) / PX_M
    };
}

/**
 * Geometría real de la Rotonda chica (1 solo carril) en la intersección de
 * Calle Maestro Marcelo López (z = 21.4 m) y Av. Cruz Roja Argentina (v = 4360).
 */
export const ROTONDA_CRUZ_ROJA_ML = {
    x: 190.54,
    z: 21.40,
    rInt: 4.2,   // Isleta central chica (8.4 m de diámetro)
    rExt: 9.2,   // Un único carril anular de 5.0 m de ancho (18.4 m diámetro exterior)
    u: -2104,
    v: 4360
};

/**
 * Convierte una lista de vértices [[u, v], ...] en un THREE.Shape listo para
 * colocarse con rotation.x = -Math.PI / 2 (donde localY = -z_mundo).
 */
function crearShapeDesdeUV(puntosUV, agujerosUV = []) {
    const pts = puntosUV.map(([u, v]) => {
        const p = uvAMundo(u, v);
        return new THREE.Vector2(p.x, -p.z);
    });
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const shape = new THREE.Shape(pts);
    for (const hUV of agujerosUV) {
        const hPts = hUV.map(([u, v]) => {
            const p = uvAMundo(u, v);
            return new THREE.Vector2(p.x, -p.z);
        });
        if (!THREE.ShapeUtils.isClockWise(hPts)) hPts.reverse();
        const path = new THREE.Path(hPts);
        shape.holes.push(path);
    }
    return shape;
}

/**
 * Crea un hueco en coordenadas de mundo [[x, z], ...] para descontar la huella L
 * del Edificio Ing. Possetto y permitir ver el Subsuelo sin oclusiones.
 */
function crearPathHuecoMundo(puntosXZ) {
    const pts = puntosXZ.map(([x, z]) => new THREE.Vector2(x, -z));
    if (!THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    return new THREE.Path(pts);
}

/**
 * Verifica si el segmento 2D (ax, az) -> (bx, bz) intersecta el rectángulo
 * [minX, maxX] x [minZ, maxZ] (algoritmo Liang-Barsky).
 */
function segmentoCruzaCajaXZ(ax, az, bx, bz, minX, maxX, minZ, maxZ) {
    const dx = bx - ax;
    const dz = bz - az;
    let t0 = 0, t1 = 1;
    const p = [-dx, dx, -dz, dz];
    const q = [ax - minX, maxX - ax, az - minZ, maxZ - az];
    for (let i = 0; i < 4; i++) {
        if (Math.abs(p[i]) < 1e-6) {
            if (q[i] < 0) return false;
        } else {
            const t = q[i] / p[i];
            if (p[i] < 0) {
                if (t > t1) return false;
                if (t > t0) t0 = t;
            } else {
                if (t < t0) return false;
                if (t < t1) t1 = t;
            }
        }
    }
    return t0 <= t1;
}

// Textura procedural para el patio de Adoquinado (adoquines articulados de hormigón)
function crearTexturaAdoquinado() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#b9b4aa';
    ctx.fillRect(0, 0, 256, 256);

    const filas = 8;
    const cols = 4;
    const w = 256 / cols;
    const h = 256 / filas;

    for (let r = 0; r < filas; r++) {
        const offset = (r % 2) * (w / 2);
        for (let col = -1; col <= cols; col++) {
            const x = col * w + offset;
            const y = r * h;
            const v = ((r * 17 + col * 31) % 18) - 9;
            const base = 186 + v;
            ctx.fillStyle = `rgb(${base},${base - 3},${base - 8})`;
            ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
            ctx.strokeStyle = 'rgba(70, 66, 60, 0.48)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
        }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.75, 0.75);
    tex.anisotropy = 4;
    return tex;
}

// Textura procedural para veredas calcáreas / losetas graníticas
function crearTexturaVereda() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d5d1c8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(110, 106, 98, 0.42)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 128; i += 32) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.6, 0.6);
    tex.anisotropy = 4;
    return tex;
}

// Textura procedural para fachadas de edificios vecinos (maqueta arquitectónica contextual)
function crearTexturaFachadaContexto() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e4e0d8';
    ctx.fillRect(0, 0, 256, 256);

    // Franjas horizontales de niveles y modulación suave de carpinterías
    ctx.fillStyle = 'rgba(95, 108, 126, 0.22)';
    ctx.fillRect(0, 56, 256, 44);
    ctx.fillRect(0, 156, 256, 44);

    ctx.strokeStyle = 'rgba(120, 116, 108, 0.35)';
    ctx.lineWidth = 3;
    for (let x = 0; x <= 256; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.18, 0.18);
    return tex;
}

// Etiqueta flotante sobria para identificar los edificios vecinos del campus
function crearEtiquetaEdificioVecino(texto, subtitulo, x, y, z) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');

    ctx.fillStyle = 'rgba(24, 30, 42, 0.78)';
    ctx.beginPath();
    ctx.roundRect(12, 14, 488, 100, 18);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(145, 168, 204, 0.65)';
    ctx.stroke();

    ctx.fillStyle = '#f4f7fb';
    ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texto, 256, subtitulo ? 50 : 64);

    if (subtitulo) {
        ctx.fillStyle = '#a9bdd8';
        ctx.font = '600 20px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(subtitulo, 256, 86);
    }

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.88 });
    const sp = new THREE.Sprite(mat);
    sp.position.set(x, y, z);
    sp.scale.set(9.2, 2.3, 1);
    return sp;
}

/**
 * Construye el entorno real de la UTN FRC alrededor del Edificio Ing. Possetto
 * (Patio de Adoquinado, Veredas, Canteros de Área Verde, Árboles relevados,
 * Calle Maestro Marcelo López y Volúmenes de Contexto de edificios vecinos).
 */
export function construirEntornoCampus({ entorno, getTemaActual, incluirAutosDecorativos = true }) {
    const yS = -0.06;
    const texAdoquinado = crearTexturaAdoquinado();
    const texVereda = crearTexturaVereda();
    const texFachada = crearTexturaFachadaContexto();

    // Estado de visualización de edificios vecinos (por defecto: traslúcidos = true)
    let vecinosTranslucidos = true;
    try {
        const guardado = localStorage.getItem('visor-vecinos-trans');
        if (guardado !== null) vecinosTranslucidos = guardado !== '0';
    } catch (e) { /* sin almacenamiento */ }

    const edificiosContexto = [];

    const mats = {
        suelo: new THREE.MeshStandardMaterial({ roughness: 0.98 }),
        adoquinado: new THREE.MeshStandardMaterial({ map: texAdoquinado, roughness: 0.92 }),
        vereda: new THREE.MeshStandardMaterial({ map: texVereda, roughness: 0.9 }),
        calle: new THREE.MeshStandardMaterial({ roughness: 0.95 }),
        canteroPasto: new THREE.MeshStandardMaterial({ roughness: 0.95 }),
        cordon: new THREE.MeshStandardMaterial({ color: 0xdcd9d0, roughness: 0.8 }),
        copa: new THREE.MeshStandardMaterial({ roughness: 0.88, flatShading: true }),
        tronco: new THREE.MeshStandardMaterial({ color: 0x65452b, roughness: 0.98 }),
        farol: new THREE.MeshStandardMaterial({ color: 0x7e8a9f, roughness: 0.55, metalness: 0.45 }),
        reja: new THREE.MeshStandardMaterial({ color: 0x2f3540, roughness: 0.6, metalness: 0.5 }),
        luz: new THREE.MeshBasicMaterial({ color: 0xfff1b8 }),
        rayaCalle: new THREE.MeshBasicMaterial({ color: 0xeef0f2 }),
        rayaAmarilla: new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
        auto: [0xC0392B, 0x2E6FD8, 0xE8E8EE, 0x2b2f3a, 0xF2B01E, 0x2b7a58].map(
            c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.48, metalness: 0.32 })
        ),
        vidrio: new THREE.MeshStandardMaterial({ color: 0x1b2433, roughness: 0.2, metalness: 0.5 })
    };

    window.__colorearEntorno = () => {
        const t = getTemaActual();
        if (!t) return;
        mats.suelo.color.setHex(t.suelo);
        mats.canteroPasto.color.setHex(t.suelo);
        mats.vereda.color.setHex(t.vereda);
        mats.adoquinado.color.setHex(t.vereda).offsetHSL(0, -0.02, -0.05);
        mats.calle.color.setHex(t.calle);
        mats.copa.color.setHex(t.copa);
        const esOscuro = t.fondo < 0x555555;
        mats.cordon.color.setHex(esOscuro ? 0x586070 : 0xdedbd2);

        const colFachada = esOscuro ? 0x485872 : 0xd8e0ec;
        const colTecho = esOscuro ? 0x39475e : 0xb8c4d4;
        const colBorde = esOscuro ? 0x7393bd : 0x5d7290;
        for (const ed of edificiosContexto) {
            ed.matPared.color.setHex(colFachada);
            ed.matTecho.color.setHex(colTecho);
            ed.matBorde.color.setHex(colBorde);
        }
    };

    // Huella en L exacta del Edificio Ing. Possetto (incluye escalinata y rampa subsuelo)
    // para que ningún plano de suelo tape el Subsuelo.
    const huecoPossettoXZ = [
        [-14.15, -10.75],
        [  6.45, -10.75],
        [  6.45,   0.25],
        [ 14.05,   0.25],
        [ 14.05,   9.30],
        [-14.15,   9.30]
    ];

    // ------------------------------------------------------------------------
    // 1. TERRENO BASE DEL CAMPUS (con recorte L bajo Possetto)
    // ------------------------------------------------------------------------
    {
        const shSuelo = new THREE.Shape([
            new THREE.Vector2(-260, -260),
            new THREE.Vector2( 260, -260),
            new THREE.Vector2( 260,  260),
            new THREE.Vector2(-260,  260)
        ]);
        shSuelo.holes.push(crearPathHuecoMundo(huecoPossettoXZ));
        const mSuelo = new THREE.Mesh(new THREE.ShapeGeometry(shSuelo), mats.suelo);
        mSuelo.rotation.x = -Math.PI / 2;
        mSuelo.position.y = yS;
        mSuelo.receiveShadow = true;
        entorno.add(mSuelo);
    }

    // ------------------------------------------------------------------------
    // 2. PATIO CENTRAL DE ADOQUINADO Y VEREDAS INTERNAS (según PLANIMETIRA.pdf)
    // ------------------------------------------------------------------------
    {
        // Gran explanada de Adoquinado entre Possetto, Central, Inchaurrondo, Salcedo y Malvinas
        const polyAdoquinadoUV = [
            [ 644, 1528],
            [ 920, 1122],
            [1222,  678],
            [1160,  630],
            [1390,  290],
            [1510,  360],
            [2360,  950],
            [2120, 1680],
            [1648, 1680],
            [1648, 1568],
            [ 644, 1568]
        ];
        const shAdoquinado = crearShapeDesdeUV(polyAdoquinadoUV);
        const mAdoq = new THREE.Mesh(new THREE.ShapeGeometry(shAdoquinado), mats.adoquinado);
        mAdoq.rotation.x = -Math.PI / 2;
        mAdoq.position.y = yS + 0.018;
        mAdoq.receiveShadow = true;
        entorno.add(mAdoq);

        // Vereda perimetral inmediata de Possetto (frente escalinata, receso ASTID/RRII,
        // pasillo lateral hacia Inchaurrondo y conexión con la vereda Norte de Edificio Central)
        const shVeredaPossetto = new THREE.Shape([
            new THREE.Vector2(-17.10,  12.10), // frente escalinata hacia Adoquinado (z = -12.10)
            new THREE.Vector2( 15.80,  12.10),
            new THREE.Vector2( 15.80, -10.80), // atrás hacia Calle Maestro M. López (z = +10.80)
            new THREE.Vector2(-17.10, -10.80)
        ]);
        shVeredaPossetto.holes.push(crearPathHuecoMundo(huecoPossettoXZ));
        const mVerPos = new THREE.Mesh(new THREE.ShapeGeometry(shVeredaPossetto), mats.vereda);
        mVerPos.rotation.x = -Math.PI / 2;
        mVerPos.position.y = yS + 0.026;
        mVerPos.receiveShadow = true;
        entorno.add(mVerPos);

        // Vereda frontal de Inchaurrondo, Salcedo y Gallardo + vereda Norte de Edificio Central
        const veredasInternasUV = [
            // Vereda a lo largo del frente de Inchaurrondo y Salcedo
            [[882, 1179], [1485, 235], [1565, 290], [955, 1230]],
            // Vereda Norte del Edificio Central (uniendo Possetto con todo el frente de Central)
            [[185, 1495], [1665, 1495], [1665, 1576], [185, 1576]],
            // Vereda Oeste del Edificio Central
            [[135, 1495], [198, 1495], [198, 2450], [135, 2450]]
        ];
        for (const polyUV of veredasInternasUV) {
            const sh = crearShapeDesdeUV(polyUV);
            const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), mats.vereda);
            m.rotation.x = -Math.PI / 2;
            m.position.y = yS + 0.028;
            m.receiveShadow = true;
            entorno.add(m);
        }
    }

    // ------------------------------------------------------------------------
    // 3. VEREDA MUNICIPAL EXTERIOR, REJA PERIMETRAL Y CALLE MAESTRO MARCELO LÓPEZ
    // ------------------------------------------------------------------------
    {
        const xMinCalle = -115;
        const xMaxVereda = 180.5;        // La vereda y el cordón llegan hasta el borde de la rotonda chica
        const xMaxCalle = 190.5;         // La calzada empalma directo con el anillo de la Rotonda (x=190.54)
        const wVeredaTotal = xMaxVereda - xMinCalle;
        const xCentroVereda = (xMinCalle + xMaxVereda) / 2;
        const wCalleTotal = xMaxCalle - xMinCalle;
        const xCentroCalle = (xMinCalle + xMaxCalle) / 2;

        // Vereda municipal exterior (z = +11.6 m a +16.4 m)
        const mVeredaExt = new THREE.Mesh(new THREE.PlaneGeometry(wVeredaTotal, 4.8), mats.vereda);
        mVeredaExt.rotation.x = -Math.PI / 2;
        mVeredaExt.position.set(xCentroVereda, yS + 0.025, 14.0);
        mVeredaExt.receiveShadow = true;
        entorno.add(mVeredaExt);

        // Cordón cuneta de hormigón (z = +16.4 m)
        const mCordonCalle = new THREE.Mesh(new THREE.BoxGeometry(wVeredaTotal, 0.16, 0.22), mats.cordon);
        mCordonCalle.position.set(xCentroVereda, yS + 0.08, 16.4);
        entorno.add(mCordonCalle);

        // Calzada asfaltada: Calle Maestro Marcelo López (z = +16.4 m a +26.4 m, ancho 10 m)
        const mCalle = new THREE.Mesh(new THREE.PlaneGeometry(wCalleTotal, 10.0), mats.calle);
        mCalle.rotation.x = -Math.PI / 2;
        mCalle.position.set(xCentroCalle, yS + 0.015, 21.4);
        mCalle.receiveShadow = true;
        entorno.add(mCalle);

        // Cordón chico central divisorio de hormigón en Calle Maestro M. López (z = 21.40, frena antes de la rotonda)
        const xFinCordonML = xMaxVereda - 1.2;
        const largoCordonCentralML = xFinCordonML - (xMinCalle + 1);
        const xCentroCordonML = (xMinCalle + 1 + xFinCordonML) / 2;
        const mCordonCentralML = new THREE.Mesh(
            new THREE.BoxGeometry(largoCordonCentralML, 0.16, 0.34),
            mats.cordon
        );
        mCordonCentralML.position.set(xCentroCordonML, yS + 0.08, 21.40);
        mCordonCentralML.castShadow = true;
        mCordonCentralML.receiveShadow = true;
        entorno.add(mCordonCentralML);
        const mPuntaCordonML = new THREE.Mesh(
            new THREE.CylinderGeometry(0.17, 0.17, 0.16, 12),
            mats.cordon
        );
        mPuntaCordonML.position.set(xFinCordonML, yS + 0.08, 21.40);
        mPuntaCordonML.castShadow = true;
        entorno.add(mPuntaCordonML);

        // Líneas discontinuas divisorias de los 2 carriles chicos por mano (z = 18.9 y z = 23.9)
        const xsRayas = [];
        for (let x = xMinCalle + 4; x < xMaxVereda - 3; x += 5.2) xsRayas.push(x);
        const geoRaya = new THREE.PlaneGeometry(2.2, 0.12);
        geoRaya.rotateX(-Math.PI / 2);
        const instRayas = new THREE.InstancedMesh(geoRaya, mats.rayaCalle, xsRayas.length * 2);
        const m4Calle = new THREE.Matrix4();
        let idxRayaML = 0;
        for (const zCarril of [18.9, 23.9]) {
            xsRayas.forEach((x) => {
                m4Calle.makeTranslation(x, yS + 0.03, zCarril);
                instRayas.setMatrixAt(idxRayaML++, m4Calle);
            });
        }
        entorno.add(instRayas);

        // Reja perimetral institucional UTN (en z = +11.55 m, con abertura real en Portón Guardia x=102..122)
        const zReja = 11.55;
        const xsPilares = [];
        for (let x = -88; x <= 156; x += 4.0) {
            if (x > 102 && x < 122) continue; // Vano de ingreso/egreso vehicular Guardia Maestro López
            xsPilares.push(x);
        }
        const tramosReja = [];
        for (let i = 0; i < xsPilares.length - 1; i++) {
            if (xsPilares[i + 1] - xsPilares[i] <= 4.5) {
                tramosReja.push((xsPilares[i] + xsPilares[i + 1]) / 2);
            }
        }
        const instPilares = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 2.1, 0.28), mats.cordon, xsPilares.length);
        const instBarrales = new THREE.InstancedMesh(new THREE.BoxGeometry(3.9, 0.06, 0.05), mats.reja, tramosReja.length * 2);
        let idxB = 0;
        xsPilares.forEach((x, idx) => {
            m4Calle.makeTranslation(x, yS + 1.05, zReja);
            instPilares.setMatrixAt(idx, m4Calle);
        });
        tramosReja.forEach((xm) => {
            m4Calle.makeTranslation(xm, yS + 1.85, zReja);
            instBarrales.setMatrixAt(idxB++, m4Calle);
            m4Calle.makeTranslation(xm, yS + 0.45, zReja);
            instBarrales.setMatrixAt(idxB++, m4Calle);
        });
        entorno.add(instPilares, instBarrales);

        // Faroles urbanos y del Patio de Adoquinado (InstancedMesh: 2 draw calls)
        const ptsFaroles = [];
        for (let x = -84; x <= 36; x += 14) ptsFaroles.push({ x, z: 15.8 });
        const farolesPatioUV = [
            [975, 1205], [1165, 965], [1345, 705], [780, 1495], [1180, 1495], [1560, 1495]
        ];
        for (const [u, v] of farolesPatioUV) {
            const pos = uvAMundo(u, v);
            ptsFaroles.push({ x: pos.x, z: pos.z });
        }
        const instPostes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.065, 4.4, 6), mats.farol, ptsFaroles.length);
        const instLuminarias = new THREE.InstancedMesh(new THREE.SphereGeometry(0.18, 8, 6), mats.luz, ptsFaroles.length);
        ptsFaroles.forEach((f, idx) => {
            m4Calle.makeTranslation(f.x, yS + 2.2, f.z);
            instPostes.setMatrixAt(idx, m4Calle);
            m4Calle.makeTranslation(f.x, yS + 4.45, f.z);
            instLuminarias.setMatrixAt(idx, m4Calle);
        });
        entorno.add(instPostes, instLuminarias);

        // Autos estacionados y circulando por Calle Maestro Marcelo López (opcional: desactivado en simulador de tráfico vivo)
        if (incluirAutosDecorativos) {
            const geoCh = new THREE.BoxGeometry(4.2, 0.8, 1.8);
            const geoCab = new THREE.BoxGeometry(2.2, 0.65, 1.6);
            const posAutosX = [-68, -52, -35, -18, -4, 9, 23, 39];
            posAutosX.forEach((x, i) => {
                const carrilesML = [17.65, 20.15, 22.65, 25.15];
                const carrilZ = carrilesML[i % carrilesML.length];
                const g = new THREE.Group();
                const cm = mats.auto[i % mats.auto.length];
                const ch = new THREE.Mesh(geoCh, cm);
                ch.position.y = 0.6;
                const cab = new THREE.Mesh(geoCab, mats.vidrio);
                cab.position.set(-0.2, 1.3, 0);
                g.add(ch, cab);
                g.position.set(x, yS + 0.02, carrilZ);
                if (i % carrilesML.length >= 2) g.rotation.y = Math.PI;
                entorno.add(g);
            });
        }
    }

    // ------------------------------------------------------------------------
    // 4. CANTEROS DE "ÁREA VERDE" EN EL PATIO DE ADOQUINADO (según PLANIMETIRA.pdf)
    // ------------------------------------------------------------------------
    {
        const canterosUV = [
            // 1. Cantero oval frente al pasillo entre Possetto e Inchaurrondo ("area verde")
            [[1088, 1082], [1222, 1082], [1232, 1115], [1218, 1146], [1095, 1146], [1076, 1115]],
            // 2. Cantero trapezoidal frente a la vereda de Edificio Central ("area verde")
            [[995, 1382], [1224, 1382], [1224, 1500], [1082, 1500], [995, 1426]],
            // 3. Cantero triangular junto a la escalinata de Inchaurrondo ("area verde")
            [[1152, 912], [1252, 776], [1252, 968]],
            // 4. Gran cantero curvo Norte frente a Edificio Malvinas (con árbol grande)
            [[1292, 662], [1692, 938], [1662, 984], [1530, 966], [1395, 996], [1292, 1060]],
            // 5. Isla verde central en media luna ("area verde")
            [[1386, 1086], [1462, 1016], [1586, 1008], [1474, 1152]],
            // 6. Gran cantero Este frente a Malvinas / Sanitarios ("area verde")
            [[1582, 1216], [1746, 976], [2145, 1252], [2038, 1408], [1762, 1310]],
            // 7. Cantero esquina entre Ala 910 de Possetto y vereda de Edificio Central
            [[248, 1445], [395, 1548], [248, 1548]]
        ];

        for (const polyUV of canterosUV) {
            const sh = crearShapeDesdeUV(polyUV);
            const geoCordon = new THREE.ExtrudeGeometry(sh, { depth: 0.18, bevelEnabled: false });
            const mCordon = new THREE.Mesh(geoCordon, mats.cordon);
            mCordon.rotation.x = -Math.PI / 2;
            mCordon.position.y = yS + 0.02;
            mCordon.castShadow = mCordon.receiveShadow = true;
            entorno.add(mCordon);

            const mPasto = new THREE.Mesh(new THREE.ShapeGeometry(sh), mats.canteroPasto);
            mPasto.rotation.x = -Math.PI / 2;
            mPasto.position.y = yS + 0.205;
            mPasto.receiveShadow = true;
            entorno.add(mPasto);
        }
    }

    // ------------------------------------------------------------------------
    // 5. VOLÚMENES DE CONTEXTO DE EDIFICIOS VECINOS (TRASLÚCIDOS Y CON AUTO-DESPEJE)
    // ------------------------------------------------------------------------
    {
        const crearVolumenEdificio = ({ nombre, subtitulo, polyUV, agujerosUV = [], alto, yTechoExtra = 0.35 }) => {
            const sh = crearShapeDesdeUV(polyUV, agujerosUV);
            const geo = new THREE.ExtrudeGeometry(sh, { depth: alto, bevelEnabled: false });

            const matPared = new THREE.MeshStandardMaterial({
                map: texFachada,
                color: 0xd8e0ec,
                roughness: 0.85,
                metalness: 0.05,
                transparent: true,
                opacity: 0.22,
                depthWrite: false
            });
            const matTecho = new THREE.MeshStandardMaterial({
                color: 0xb8c4d4,
                roughness: 0.78,
                metalness: 0.15,
                transparent: true,
                opacity: 0.18,
                depthWrite: false
            });
            const matBorde = new THREE.LineBasicMaterial({
                color: 0x6982a4,
                transparent: true,
                opacity: 0.38,
                depthWrite: false
            });

            const mesh = new THREE.Mesh(geo, [matTecho, matPared]);
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.y = yS + 0.02;
            mesh.renderOrder = 2;
            entorno.add(mesh);

            const edges = new THREE.EdgesGeometry(geo, 28);
            const line = new THREE.LineSegments(edges, matBorde);
            line.rotation.x = -Math.PI / 2;
            line.position.y = yS + 0.02;
            line.renderOrder = 3;
            entorno.add(line);

            let sx = 0, sz = 0;
            let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
            for (const [u, v] of polyUV) {
                const p = uvAMundo(u, v);
                sx += p.x;
                sz += p.z;
                if (p.x < minX) minX = p.x;
                if (p.x > maxX) maxX = p.x;
                if (p.z < minZ) minZ = p.z;
                if (p.z > maxZ) maxZ = p.z;
            }
            const cx = sx / polyUV.length;
            const cz = sz / polyUV.length;
            let etq = null;
            if (nombre) {
                etq = crearEtiquetaEdificioVecino(nombre, subtitulo, cx, yS + alto + yTechoExtra + 2.6, cz);
                entorno.add(etq);
            }

            edificiosContexto.push({
                nombre,
                mesh,
                line,
                etq,
                matPared,
                matTecho,
                matBorde,
                minX,
                maxX,
                minZ,
                maxZ,
                alto
            });
        };

        // 5.1. EDIFICIO ING. INCHAURRONDO (lindero al Oeste/-X de Possetto)
        crearVolumenEdificio({
            nombre: 'EDIFICIO ING. INCHAURRONDO',
            subtitulo: 'Contexto Campus UTN FRC',
            polyUV: [
                [ 614,  905],
                [ 920, 1122],
                [1222,  678],
                [1155,  632],
                [1232,  515],
                [ 995,  350]
            ],
            alto: 8.2
        });
        crearVolumenEdificio({
            nombre: '',
            polyUV: [
                [1075, 895],
                [1135, 938],
                [1210, 825],
                [1150, 782]
            ],
            alto: 1.35
        });

        // 5.2. EDIFICIO ING. SALCEDO
        crearVolumenEdificio({
            nombre: 'EDIFICIO ING. SALCEDO',
            subtitulo: 'Contexto Campus UTN FRC',
            polyUV: [
                [1012, 325],
                [1252, 490],
                [1388, 290],
                [1148, 125]
            ],
            alto: 7.6
        });

        // 5.3. EDIFICIO DR. GALLARDO
        crearVolumenEdificio({
            nombre: 'EDIFICIO DR. GALLARDO',
            subtitulo: 'Contexto Campus UTN FRC',
            polyUV: [
                [1205,   40],
                [1485,  235],
                [1760, -170],
                [1480, -365]
            ],
            alto: 8.0
        });

        // 5.4. EDIFICIO MALVINAS
        crearVolumenEdificio({
            nombre: 'EDIFICIO MALVINAS',
            subtitulo: 'Contexto Campus UTN FRC',
            polyUV: [
                [1292,  610],
                [1495,  312],
                [2210,  805],
                [2005, 1105]
            ],
            alto: 8.6
        });

        // 5.5. EDIFICIO ING. MADERS
        crearVolumenEdificio({
            nombre: 'EDIFICIO ING. MADERS',
            subtitulo: 'Contexto Campus UTN FRC',
            polyUV: [
                [2005, 1105],
                [2210,  805],
                [3010, 1365],
                [2805, 1665]
            ],
            alto: 8.2
        });

        // 5.6. EDIFICIO CENTRAL
        crearVolumenEdificio({
            nombre: 'EDIFICIO CENTRAL',
            subtitulo: 'Pabellón Principal UTN FRC',
            polyUV: [
                [ 198, 1576],
                [1285, 1576],
                [1285, 1384],
                [1368, 1384],
                [1368, 1576],
                [1648, 1576],
                [1648, 2720],
                [ 198, 2720]
            ],
            agujerosUV: [
                [[740, 1850], [1105, 1850], [1105, 2480], [740, 2480]]
            ],
            alto: 11.2
        });

        // 5.7. PABELLÓN DE SANITARIOS
        crearVolumenEdificio({
            nombre: 'SANITARIOS',
            subtitulo: 'Patio Central',
            polyUV: [
                [1790, 1580],
                [1895, 1495],
                [1980, 1600],
                [1875, 1685]
            ],
            alto: 4.1
        });

        // 5.8. AUDITORIO UTN FRC
        crearVolumenEdificio({
            nombre: 'AUDITORIO',
            subtitulo: 'Sector Sur · Central',
            polyUV: [
                [ 655, 2810],
                [1235, 2810],
                [1235, 3230],
                [ 655, 3230]
            ],
            alto: 8.5
        });

        // 5.9. EDIFICIO DE LABORATORIOS
        crearVolumenEdificio({
            nombre: 'EDIFICIO DE LABORATORIOS',
            subtitulo: 'Contexto Campus UTN FRC',
            polyUV: [
                [2115, 2005],
                [2595, 2005],
                [2595, 2750],
                [2115, 2750]
            ],
            alto: 8.2
        });

        // 5.10. EDIFICIO ING. SUELDO
        crearVolumenEdificio({
            nombre: 'EDIFICIO ING. SUELDO',
            subtitulo: 'Sector Este UTN FRC',
            polyUV: [
                [3055, 1620],
                [3385, 1620],
                [3385, 1875],
                [3055, 1875]
            ],
            alto: 7.2
        });

        // 5.11. EDIFICIO ING. SORO
        crearVolumenEdificio({
            nombre: 'EDIFICIO ING. SORO',
            subtitulo: 'Sector Este UTN FRC',
            polyUV: [
                [3055, 1925],
                [3560, 1925],
                [3560, 2675],
                [3055, 2675]
            ],
            alto: 8.0
        });

        // 5.12. COMEDOR UNIVERSITARIO
        crearVolumenEdificio({
            nombre: 'COMEDOR UNIVERSITARIO',
            subtitulo: 'Sector Sur-Este',
            polyUV: [
                [3065, 2945],
                [3560, 2945],
                [3560, 3440],
                [3065, 3440]
            ],
            alto: 5.0
        });

        // 5.13. SERVICIOS GENERALES
        crearVolumenEdificio({
            nombre: 'SERVICIOS GENERALES',
            subtitulo: 'Sector Sur-Oeste',
            polyUV: [
                [-550, 3170],
                [ -20, 3170],
                [ -20, 3670],
                [-550, 3670]
            ],
            alto: 5.4
        });

        // 5.14. A.V.E.I.T.
        crearVolumenEdificio({
            nombre: 'A.V.E.I.T.',
            subtitulo: 'Esquina Cruz Roja y M. López',
            polyUV: [
                [-1340, 3460],
                [ -890, 3460],
                [ -890, 4050],
                [-1340, 4050]
            ],
            alto: 4.8
        });

        // 5.15. GUARDIA Y DASUTEN
        crearVolumenEdificio({
            nombre: 'GUARDIA / DASUTEN',
            subtitulo: 'Acceso Maestro M. López',
            polyUV: [
                [-830, 2670],
                [-585, 2670],
                [-585, 2960],
                [-830, 2960]
            ],
            alto: 3.6
        });

        // 5.16. PLANTA PILOTO
        crearVolumenEdificio({
            nombre: 'PLANTA PILOTO',
            subtitulo: 'Sector Norte-Este',
            polyUV: [
                [2885,  110],
                [3090,  110],
                [3090, 1070],
                [2885, 1070]
            ],
            alto: 6.8
        });
    }

    // ------------------------------------------------------------------------
    // 5b. VIALIDAD INTERNA, PLAYONES DE ESTACIONAMIENTO Y AV. CRUZ ROJA
    // ------------------------------------------------------------------------
    {
        const agregarSuperficieUV = (polyUV, mat, yOffset, agujerosUV = []) => {
            const sh = crearShapeDesdeUV(polyUV, agujerosUV);
            const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat);
            m.rotation.x = -Math.PI / 2;
            m.position.y = yS + yOffset;
            m.receiveShadow = true;
            entorno.add(m);
            return m;
        };

        // Calzada de Av. Cruz Roja Argentina (extendida al Oeste pasando la Rotonda) y vereda norte frentista
        // Tramo Este (frente a UTN, 2 carriles chicos por mano) desde el borde de la rotonda hacia el Este
        agregarSuperficieUV([[-2330, 4240], [4550, 4240], [4550, 4480], [-2330, 4480]], mats.calle, 0.015);
        // Tramo Oeste de la rotonda: calzada angosta de UN solo carril por sentido (v = 4285 a 4435, ~7.1 m)
        agregarSuperficieUV([[-3250, 4285], [-2300, 4285], [-2300, 4435], [-3250, 4435]], mats.calle, 0.015);
        agregarSuperficieUV([[-1910, 4170], [4550, 4170], [4550, 4240], [-1910, 4240]], mats.vereda, 0.022);

        // Cordón chico central divisorio y carriles de Av. Cruz Roja Argentina (2 carriles chicos por mano)
        {
            const tramosCR = [
                [-3220, -2325], // Tramo Oeste de la rotonda (1 solo carril por sentido)
                [-1885,  4520]  // Tramo Este de la rotonda (frente a UTN)
            ];
            const rayasCR = [];
            for (const [uA, uB] of tramosCR) {
                // Cordón chico central de hormigón (v = 4360)
                const p0 = uvAMundo(uA, 4360);
                const p1 = uvAMundo(uB, 4360);
                const len = Math.hypot(p1.x - p0.x, p1.z - p0.z);
                const ang = Math.atan2(p1.z - p0.z, p1.x - p0.x);
                const mCordonCR = new THREE.Mesh(
                    new THREE.BoxGeometry(len, 0.16, 0.34),
                    mats.cordon
                );
                mCordonCR.position.set((p0.x + p1.x) / 2, yS + 0.08, (p0.z + p1.z) / 2);
                mCordonCR.rotation.y = -ang;
                mCordonCR.castShadow = true;
                mCordonCR.receiveShadow = true;
                entorno.add(mCordonCR);

                // Puntas redondeadas hacia la rotonda
                const pPunta = (uA < -2500) ? p1 : p0;
                const mPuntaCR = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.17, 0.17, 0.16, 12),
                    mats.cordon
                );
                mPuntaCR.position.set(pPunta.x, yS + 0.08, pPunta.z);
                mPuntaCR.castShadow = true;
                entorno.add(mPuntaCR);

                // Discontinuas divisorias de cada mano (v = 4300 y v = 4420), paso ~5.2 m (~110 px).
                // El tramo Oeste tiene un solo carril por sentido: no lleva líneas divisorias de carril.
                const esTramoOeste = uA < -2500;
                for (const vCarril of (esTramoOeste ? [] : [4300, 4420])) {
                    for (let u = uA + 40; u < uB - 40; u += 110) {
                        const p0 = uvAMundo(u, vCarril);
                        const p1 = uvAMundo(u + 46, vCarril);
                        rayasCR.push({
                            x: (p0.x + p1.x) / 2,
                            z: (p0.z + p1.z) / 2,
                            ang: Math.atan2(p1.z - p0.z, p1.x - p0.x)
                        });
                    }
                }
            }
            if (rayasCR.length > 0) {
                const geoRayaCR = new THREE.PlaneGeometry(2.2, 0.12);
                geoRayaCR.rotateX(-Math.PI / 2);
                const instCR = new THREE.InstancedMesh(geoRayaCR, mats.rayaCalle, rayasCR.length);
                const qCR = new THREE.Quaternion();
                const eCR = new THREE.Euler();
                const sCR = new THREE.Vector3(1, 1, 1);
                const posCR = new THREE.Vector3();
                const m4CR = new THREE.Matrix4();
                rayasCR.forEach((r, idx) => {
                    posCR.set(r.x, yS + 0.03, r.z);
                    eCR.set(0, -r.ang, 0);
                    qCR.setFromEuler(eCR);
                    m4CR.compose(posCR, qCR, sCR);
                    instCR.setMatrixAt(idx, m4CR);
                });
                entorno.add(instCR);
            }
        }

        // --------------------------------------------------------------------
        // ROTONDA CHICA REAL (1 SOLO CARRIL): CRUCE M. LÓPEZ × AV. CRUZ ROJA
        // --------------------------------------------------------------------
        {
            const { x: rx, z: rz, rInt, rExt } = ROTONDA_CRUZ_ROJA_ML;
            const gRotonda = new THREE.Group();
            gRotonda.name = 'rotonda_cruz_roja_ml';
            gRotonda.position.set(rx, yS, rz);

            // 1. Calzada asfaltada de un único carril (sin línea divisoria interna)
            const mAsfaltoRot = new THREE.Mesh(new THREE.CircleGeometry(rExt, 40), mats.calle);
            mAsfaltoRot.rotation.x = -Math.PI / 2;
            mAsfaltoRot.position.y = 0.018;
            mAsfaltoRot.receiveShadow = true;
            gRotonda.add(mAsfaltoRot);

            // 2. Líneas de "Ceda el Paso" en los 3 ingresos a la rotonda chica
            const angulosIngreso = [
                Math.PI,                        // Llegada desde Maestro López
                Math.atan2(-EZ_U, -EX_U),       // Llegada desde Cruz Roja Este
                Math.atan2(EZ_U, EX_U)          // Llegada desde Cruz Roja Oeste
            ];
            for (const ang of angulosIngreso) {
                for (let k = -1; k <= 1; k++) {
                    const mCeda = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.38), mats.rayaCalle);
                    mCeda.rotation.x = -Math.PI / 2;
                    const dist = rExt + 0.45;
                    const lat = k * 1.25;
                    mCeda.position.set(
                        Math.cos(ang) * dist - Math.sin(ang) * lat,
                        0.033,
                        Math.sin(ang) * dist + Math.cos(ang) * lat
                    );
                    mCeda.rotation.y = -ang;
                    gRotonda.add(mCeda);
                }
            }

            // 3. Cordón cuneta circular e isleta central chica
            const mCordonInt = new THREE.Mesh(new THREE.CylinderGeometry(rInt + 0.28, rInt + 0.34, 0.20, 32), mats.cordon);
            mCordonInt.position.y = 0.10;
            mCordonInt.receiveShadow = true;
            mCordonInt.castShadow = true;
            gRotonda.add(mCordonInt);

            const mIsleta = new THREE.Mesh(new THREE.CylinderGeometry(rInt, rInt, 0.24, 32), mats.canteroPasto);
            mIsleta.position.y = 0.12;
            mIsleta.receiveShadow = true;
            gRotonda.add(mIsleta);

            // 4. Columna de alumbrado central única en la isleta chica
            const mPosteCent = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 5.0, 8), mats.farol);
            mPosteCent.position.y = 2.6;
            mPosteCent.castShadow = true;
            gRotonda.add(mPosteCent);
            const mLuzCent = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), mats.luz);
            mLuzCent.position.y = 5.15;
            gRotonda.add(mLuzCent);

            entorno.add(gRotonda);
        }

        // Acceso Real Maestro Marcelo López y Garganta Garita Maestro López (al norte de Servicios Generales, sin pisar edificio)
        agregarSuperficieUV([[-1150, 2965], [160, 2965], [160, 3155], [-1150, 3155]], mats.calle, 0.016);
        // Conector Este de Servicios Generales hacia Corredor Principal Sur
        agregarSuperficieUV([[-10, 3155], [160, 3155], [160, 3630], [-10, 3630]], mats.calle, 0.016);
        // Explanada Oeste de Servicios Generales hacia Estacionamiento Cubierto de Autos y Motos/Bicis
        agregarSuperficieUV([[-840, 3155], [-560, 3155], [-560, 3730], [-840, 3730]], mats.calle, 0.016);

        // Corredor vial interno Sur (desde el Este de Servicios Generales hasta Garita Cruz Roja)
        agregarSuperficieUV([[-10, 3460], [3060, 3460], [3060, 3630], [-10, 3630]], mats.calle, 0.016);
        // Corredor vial interno Este (Garita Cruz Roja -> Laboratorios / Soro / Sueldo)
        agregarSuperficieUV([[2600, 1840], [3045, 1840], [3045, 4240], [2600, 4240]], mats.calle, 0.016);

        // Playón Sur / Frontal Cruz Roja y entorno Auditorio/Laboratorios
        agregarSuperficieUV(
            [[40, 2790], [2540, 2790], [2540, 4170], [40, 4170]],
            mats.calle,
            0.012,
            [[[645, 2800], [1245, 2800], [1245, 3240], [645, 3240]]]
        );
        // Playones Cubierto de Autos y Cubierto de Bicicletas/Motos
        agregarSuperficieUV([[-830, 3720], [-560, 3720], [-560, 3885], [-830, 3885]], mats.calle, 0.012);
        agregarSuperficieUV([[-580, 3740], [-20, 3740], [-20, 4160], [-580, 4160]], mats.calle, 0.012);

        // Calles y Playones de Playa Este (respetando áreas verdes de Sueldo, Soro y Comedor)
        agregarSuperficieUV([[3385, 1375], [4020, 1375], [4020, 1840], [3385, 1840]], mats.calle, 0.012);
        agregarSuperficieUV([[3045, 1840], [4420, 1840], [4420, 1960], [3045, 1960]], mats.calle, 0.014);
        agregarSuperficieUV([[3570, 1375], [4420, 1375], [4420, 4170], [3570, 4170]], mats.calle, 0.012);
        agregarSuperficieUV([[3045, 3445], [4420, 3445], [4420, 4170], [3045, 4170]], mats.calle, 0.012);

        // Camino conector trasero (entre Edificio Maders/Sueldo y Planta Piloto) + Playa Norte (Malvinas/Gallardo) + Calle Norte de Playa Este
        agregarSuperficieUV([
            [1580,  210],
            [2380,  770],
            [3020, 1220],
            [3260, 1375],
            [4420, 1375],
            [4420, 1245],
            [3140, 1245],
            [2990, 1205],
            [2875, 1135],
            [2780,  990],
            [2820,  310],
            [2020, -245],
            [1580,  210]
        ], mats.calle, 0.014);
    }

    // ------------------------------------------------------------------------
    // 6. ARBOLADO REAL RELEVADO EN PLANIMETIRA.pdf + ARBOLADO DE VEREDA
    // ------------------------------------------------------------------------
    {
        const arbolesPlanUV = [
            [1222,  725, 1.35],
            [1445,  845, 2.35],
            [1755, 1060, 2.25],
            [1935, 1185, 1.65],
            [1920, 1265, 1.55],
            [2065, 1275, 1.45],
            [1512, 1435, 1.25],
            [1608, 1465, 1.25],
            [ 122, 1665, 1.35],
            [ 122, 1765, 1.40],
            [ 122, 1875, 1.45],
            [ 155, 1525, 1.25],
            [  60, 1610, 1.30]
        ];

        const listaArbolesXZ = arbolesPlanUV.map(([u, v, esc]) => {
            const p = uvAMundo(u, v);
            return { x: p.x, z: p.z, esc, yBase: yS + 0.15 };
        });

        for (let x = -82; x <= 34; x += 9.5) {
            listaArbolesXZ.push({ x, z: 15.4, esc: 1.05, yBase: yS + 0.02 });
        }

        const total = listaArbolesXZ.length;
        const iTronco = new THREE.InstancedMesh(
            new THREE.CylinderGeometry(0.14, 0.22, 1.8, 7),
            mats.tronco,
            total
        );
        const iCopa = new THREE.InstancedMesh(
            new THREE.IcosahedronGeometry(1.15, 1),
            mats.copa,
            total
        );
        iTronco.castShadow = iCopa.castShadow = true;
        iTronco.receiveShadow = iCopa.receiveShadow = true;

        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();

        listaArbolesXZ.forEach((arb, idx) => {
            const altTronco = 1.8 * Math.min(arb.esc, 1.45);
            q.identity();
            m4.compose(
                new THREE.Vector3(arb.x, arb.yBase + altTronco / 2, arb.z),
                q,
                new THREE.Vector3(arb.esc * 0.85, Math.min(arb.esc, 1.45), arb.esc * 0.85)
            );
            iTronco.setMatrixAt(idx, m4);

            e.set((idx * 0.37) % 0.4, (idx * 1.31) % 6.28, (idx * 0.23) % 0.4);
            q.setFromEuler(e);
            const rCopa = 1.25 * arb.esc;
            m4.compose(
                new THREE.Vector3(arb.x, arb.yBase + altTronco + rCopa * 0.55, arb.z),
                q,
                new THREE.Vector3(rCopa, rCopa * 0.82, rCopa)
            );
            iCopa.setMatrixAt(idx, m4);
        });

        iTronco.count = iCopa.count = total;
        entorno.add(iTronco, iCopa);
    }

    // ------------------------------------------------------------------------
    // 7. MODO TRASLÚCIDO + AUTO-DESPEJE INTELIGENTE DE CÁMARA (FRENTE POSSETTO)
    // ------------------------------------------------------------------------
    function aplicarEstadoVecinos(estorbandoSet = new Set(), forzar = false) {
        for (const ed of edificiosContexto) {
            const estorba = estorbandoSet.has(ed);
            const claveEstado = estorba ? 'estorba' : (vecinosTranslucidos ? 'trans' : 'solido');
            if (!forzar && ed._estadoActual === claveEstado) continue;
            ed._estadoActual = claveEstado;

            const usarTrans = vecinosTranslucidos || estorba;
            const cambioTrans = ed.matPared.transparent !== usarTrans;
            ed.matPared.transparent = usarTrans;
            ed.matTecho.transparent = usarTrans;
            ed.matPared.depthWrite = !usarTrans;
            ed.matTecho.depthWrite = !usarTrans;
            ed.mesh.castShadow = !usarTrans;

            if (estorba) {
                ed.matPared.opacity = 0.035;
                ed.matTecho.opacity = 0.025;
                ed.matBorde.opacity = 0.14;
                if (ed.etq) ed.etq.visible = false;
            } else if (vecinosTranslucidos) {
                ed.matPared.opacity = 0.22;
                ed.matTecho.opacity = 0.17;
                ed.matBorde.opacity = 0.38;
                if (ed.etq) {
                    ed.etq.visible = true;
                    ed.etq.material.opacity = 0.85;
                }
            } else {
                ed.matPared.opacity = 1.0;
                ed.matTecho.opacity = 1.0;
                ed.matBorde.opacity = 0.55;
                if (ed.etq) {
                    ed.etq.visible = true;
                    ed.etq.material.opacity = 0.95;
                }
            }
            if (cambioTrans) {
                ed.matPared.needsUpdate = true;
                ed.matTecho.needsUpdate = true;
            }
        }
    }

    let _ultCamX = 1e9, _ultCamY = 1e9, _ultCamZ = 1e9, _ultTgtX = 1e9, _ultTgtZ = 1e9;
    entorno.userData.actualizarCamara = (cam, target) => {
        if (!cam || !target) return;
        const cx = cam.position.x;
        const cy = cam.position.y;
        const cz = cam.position.z;
        const tx = target.x;
        const tz = target.z;

        // Solo recalcular si la cámara o el objetivo se movieron al menos 35 cm
        if (
            Math.abs(cx - _ultCamX) < 0.35 &&
            Math.abs(cy - _ultCamY) < 0.35 &&
            Math.abs(cz - _ultCamZ) < 0.35 &&
            Math.abs(tx - _ultTgtX) < 0.35 &&
            Math.abs(tz - _ultTgtZ) < 0.35
        ) {
            return;
        }
        _ultCamX = cx; _ultCamY = cy; _ultCamZ = cz; _ultTgtX = tx; _ultTgtZ = tz;

        const estorbando = new Set();
        for (const ed of edificiosContexto) {
            const margenCam = 5.5;
            const camDentro = (
                cx >= ed.minX - margenCam && cx <= ed.maxX + margenCam &&
                cz >= ed.minZ - margenCam && cz <= ed.maxZ + margenCam &&
                cy <= ed.alto + 14
            );
            const cruzaVista = (
                cy <= ed.alto + 16 &&
                segmentoCruzaCajaXZ(cx, cz, tx, tz, ed.minX - 1.5, ed.maxX + 1.5, ed.minZ - 1.5, ed.maxZ + 1.5)
            );
            if (camDentro || cruzaVista) {
                estorbando.add(ed);
            }
        }
        aplicarEstadoVecinos(estorbando);
    };

    // Aplicar colores del tema activo y desactivar raycast sobre el contexto
    window.__colorearEntorno();
    aplicarEstadoVecinos();
    entorno.traverse(o => {
        if (o.isMesh || o.isInstancedMesh || o.isSprite || o.isLine) {
            o.raycast = () => {};
        }
    });

    // ------------------------------------------------------------------------
    // 8. CONTROLES UI: SACAR TODO EL CONTEXTO Y VECINOS TRASLÚCIDOS
    // ------------------------------------------------------------------------
    const chkEntorno = document.getElementById('chk-entorno');
    const btnEntorno = document.getElementById('btn-toggle-entorno');
    const chkVecinosTrans = document.getElementById('chk-vecinos-trans');
    const btnVecinosTrans = document.getElementById('btn-toggle-vecinos-trans');

    let visEntorno = true;
    try { visEntorno = localStorage.getItem('visor-entorno') !== '0'; } catch (er) { /* sin almacenamiento */ }

    const sincronizarUIEntorno = () => {
        entorno.visible = visEntorno;
        if (chkEntorno) chkEntorno.checked = visEntorno;
        if (btnEntorno) {
            btnEntorno.classList.toggle('active', visEntorno);
            btnEntorno.textContent = visEntorno ? '🌳 Sacar contexto' : '🌳 Mostrar contexto';
        }
        try { localStorage.setItem('visor-entorno', visEntorno ? '1' : '0'); } catch (er) { /* */ }
    };

    const sincronizarUIVecinos = () => {
        if (chkVecinosTrans) chkVecinosTrans.checked = vecinosTranslucidos;
        if (btnVecinosTrans) {
            btnVecinosTrans.classList.toggle('active', vecinosTranslucidos);
            btnVecinosTrans.textContent = vecinosTranslucidos ? '🏛️ Vecinos: Traslúcidos' : '🏛️ Vecinos: Sólidos';
        }
        try { localStorage.setItem('visor-vecinos-trans', vecinosTranslucidos ? '1' : '0'); } catch (er) { /* */ }
        _ultCamX = 1e9;
        aplicarEstadoVecinos(new Set(), true);
    };

    sincronizarUIEntorno();
    sincronizarUIVecinos();

    if (chkEntorno) {
        chkEntorno.addEventListener('change', () => {
            visEntorno = chkEntorno.checked;
            sincronizarUIEntorno();
        });
    }
    if (btnEntorno) {
        btnEntorno.addEventListener('click', () => {
            visEntorno = !visEntorno;
            sincronizarUIEntorno();
        });
    }
    if (chkVecinosTrans) {
        chkVecinosTrans.addEventListener('change', () => {
            vecinosTranslucidos = chkVecinosTrans.checked;
            sincronizarUIVecinos();
        });
    }
    if (btnVecinosTrans) {
        btnVecinosTrans.addEventListener('click', () => {
            vecinosTranslucidos = !vecinosTranslucidos;
            sincronizarUIVecinos();
        });
    }
}
