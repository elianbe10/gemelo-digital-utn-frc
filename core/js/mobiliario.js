import * as THREE from 'three';

// ---------------------------------------------------------------------
// TEXTURAS PROCEDURALES PARA MOBILIARIO
// ---------------------------------------------------------------------

let _texTarimaCache = null;
function crearTexturaTarimaMadera() {
    if (_texTarimaCache) return _texTarimaCache;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Base de madera clara / roble institucional
    ctx.fillStyle = '#c59b6d';
    ctx.fillRect(0, 0, 512, 512);

    // Listones de entablonado (tablillas de piso de madera parquet)
    const anchoListon = 32;
    const largoListon = 128;

    ctx.strokeStyle = 'rgba(100, 65, 35, 0.45)';
    ctx.lineWidth = 1.5;

    for (let x = 0; x < 512; x += anchoListon) {
        // Línea longitudinal entre tablas
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();

        // Variación tonal entre tablas individuales
        for (let y = 0; y < 512; y += largoListon) {
            const shiftY = ((x / anchoListon) % 2 === 0) ? 0 : largoListon / 2;
            const yPos = (y + shiftY) % 512;

            ctx.beginPath();
            ctx.moveTo(x, yPos);
            ctx.lineTo(x + anchoListon, yPos);
            ctx.stroke();

            // Tinte sutil por tabla
            const t = Math.random();
            if (t > 0.6) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
            } else if (t < 0.3) {
                ctx.fillStyle = 'rgba(80, 45, 20, 0.08)';
            } else {
                ctx.fillStyle = 'rgba(0, 0, 0, 0)';
            }
            ctx.fillRect(x + 1, yPos + 1, anchoListon - 2, largoListon - 2);
        }
    }

    // Vetas suaves de madera
    ctx.fillStyle = 'rgba(120, 75, 40, 0.04)';
    for (let i = 0; i < 40; i++) {
        const y = Math.random() * 512;
        ctx.fillRect(0, y, 512, 1 + Math.random() * 3);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    tex.repeat.set(0.55, 0.55);
    _texTarimaCache = tex;
    return tex;
}

let _texPantallaCache = null;
function crearTexturaPantallaPC() {
    if (_texPantallaCache) return _texPantallaCache;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');

    // Fondo escritorio Windows / Linux UTN FRC
    const grad = ctx.createLinearGradient(0, 0, 256, 160);
    grad.addColorStop(0, '#0a2540');
    grad.addColorStop(1, '#001020');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 160);

    // Barra de tareas inferior
    ctx.fillStyle = '#061325';
    ctx.fillRect(0, 142, 256, 18);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(8, 145, 12, 12);

    // Ventanas abiertas (código / consola / browser)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(20, 20, 160, 100);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(20, 20, 160, 100);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(20, 20, 160, 16);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('terminal - utn@possetto', 26, 32);

    // Líneas de código
    ctx.fillStyle = '#4ade80';
    ctx.font = '8px monospace';
    ctx.fillText('$ gcc -Wall main.c -o app', 26, 52);
    ctx.fillText('$ ./app', 26, 68);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText('UTN FRC · Lab 930 OK', 26, 84);

    const tex = new THREE.CanvasTexture(canvas);
    _texPantallaCache = tex;
    return tex;
}

let _texSalidaCache = null;
function crearTexturaSalidaAcrilico(espejado = false) {
    const key = espejado ? 'rev' : 'fwd';
    if (!_texSalidaCache) _texSalidaCache = {};
    if (_texSalidaCache[key]) return _texSalidaCache[key];

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    // Fondo de placa acrílica transparente con leve tinte verdoso en bordes
    ctx.fillStyle = 'rgba(210, 255, 230, 0.14)';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.75)';
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, 250, 122);

    ctx.save();
    if (espejado) {
        ctx.translate(256, 0);
        ctx.scale(-1, 1);
    }
    ctx.shadowColor = '#22c55e';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 62px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SALIDA', 128, 68);
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    _texSalidaCache[key] = tex;
    return tex;
}

// ---------------------------------------------------------------------
// CONSTRUCTOR DE MOBILIARIO DE AULA DE 56 MÁQUINAS (AULAS 910, 920, 930)
// ---------------------------------------------------------------------

export function construirLaboratorio56({ piso, grupo, pxAMundo }) {
    const grpLab = new THREE.Group();
    grpLab.name = `mobiliario_lab56_${piso}`;

    // Materiales compartidos
    const texTarima = crearTexturaTarimaMadera();
    texTarima.repeat.set(0.55, 0.55);
    const matTarima = new THREE.MeshStandardMaterial({
        map: texTarima,
        roughness: 0.38,
        metalness: 0.05
    });

    const matBordeMadera = new THREE.MeshStandardMaterial({
        color: 0x8c5828,
        roughness: 0.42,
        metalness: 0.08
    });

    const matMesaTapa = new THREE.MeshStandardMaterial({
        color: 0xf3f4f6,
        roughness: 0.35,
        metalness: 0.05
    });

    const matMetalGris = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.4,
        metalness: 0.8
    });

    const matMonitorGris = new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.5,
        metalness: 0.3
    });

    const texPantalla = crearTexturaPantallaPC();
    const matPantalla = new THREE.MeshBasicMaterial({
        map: texPantalla
    });

    const matSilla = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.6,
        metalness: 0.2
    });

    const matSillaBlanca = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.3,
        metalness: 0.1
    });

    const es3p = piso === '3p';
    const dMesaLado = 3.10;
    const pyNorteOeste = es3p ? 602 : (piso === '2p' ? 596 : 594);
    const pyNorteEste = es3p ? 608 : 602;
    const pySur = es3p ? 1078 : 1072;
    const zParedNorteOeste = pxAMundo ? pxAMundo(piso, 0, pyNorteOeste).z : (es3p ? 5.298 : (piso === '2p' ? 5.193 : 5.158));
    const zParedNorteEste = pxAMundo ? pxAMundo(piso, 0, pyNorteEste).z : (es3p ? 5.404 : 5.298);
    const zParedSur = pxAMundo ? pxAMundo(piso, 0, pySur).z : (es3p ? 13.649 : 13.544);

    const zMinNorteOeste = zParedNorteOeste + 0.008;
    const zMinNorteEste = zParedNorteEste + 0.008;
    const zMaxSur = zParedSur - 0.008;
    const zMinSur = zMaxSur - dMesaLado;

    // Centro transversal exacto del aula (alineado con el pasillo central entre bancos pegados a pared)
    const zCentroAula = ((zMinNorteEste + dMesaLado) + zMinSur) / 2;

    // -----------------------------------------------------------------
    // 1. PLATAFORMA / TARIMA DOCENTE TRAPEZOIDAL EN EL CENTRO DEL FRENTE
    // -----------------------------------------------------------------
    const hTarima = 0.15;
    const xParedFrente = pxAMundo ? (pxAMundo(piso, 924, 0).x + 0.005) : 3.145;
    const xHombro = 3.72;      // tramo recto inicial desde la pared antes del chanfle diagonal
    const xFrenteTarima = 5.20;
    const semiAnchoFondo = 2.15;  // 4.30 m de base mayor contra la pared
    const semiAnchoFrente = 1.25; // 2.50 m de base menor hacia los bancos

    // Definición del polígono trapezoidal en el plano (X, Z)
    const ptsTrapecio = [
        new THREE.Vector2(xParedFrente, zCentroAula - semiAnchoFondo),
        new THREE.Vector2(xHombro,      zCentroAula - semiAnchoFondo),
        new THREE.Vector2(xFrenteTarima, zCentroAula - semiAnchoFrente),
        new THREE.Vector2(xFrenteTarima, zCentroAula + semiAnchoFrente),
        new THREE.Vector2(xHombro,      zCentroAula + semiAnchoFondo),
        new THREE.Vector2(xParedFrente, zCentroAula + semiAnchoFondo)
    ];
    const shapeTarima = new THREE.Shape(ptsTrapecio);
    const geoTarima = new THREE.ExtrudeGeometry(shapeTarima, {
        depth: hTarima,
        bevelEnabled: false
    });
    // Al rotar +90° en X: shape.x -> X, shape.y -> Z, extrude(Z) -> -Y (por lo que subimos a y = hTarima)
    geoTarima.rotateX(Math.PI / 2);
    geoTarima.translate(0, hTarima, 0);

    const mTarima = new THREE.Mesh(geoTarima, matTarima);
    mTarima.receiveShadow = true;
    mTarima.castShadow = true;
    grpLab.add(mTarima);

    // Moldura / zócalo perimetral de madera en todos los bordes frontales y diagonales del trapecio
    const agregarBordeTramo = (x1, z1, x2, z2) => {
        const dx = x2 - x1;
        const dz = z2 - z1;
        const largo = Math.hypot(dx, dz) + 0.02;
        const ang = Math.atan2(dz, dx);
        const mBorde = new THREE.Mesh(new THREE.BoxGeometry(largo, hTarima + 0.012, 0.035), matBordeMadera);
        mBorde.position.set((x1 + x2) / 2, hTarima / 2, (z1 + z2) / 2);
        mBorde.rotation.y = -ang;
        mBorde.castShadow = true;
        grpLab.add(mBorde);
    };
    for (let i = 0; i < ptsTrapecio.length - 1; i++) {
        agregarBordeTramo(ptsTrapecio[i].x, ptsTrapecio[i].y, ptsTrapecio[i + 1].x, ptsTrapecio[i + 1].y);
    }

    // Escritorio docente sobre la tarima trapezoidal (ubicado hacia el borde frontal-derecho como en la cámara)
    const grpDocente = new THREE.Group();
    const wEsc = 1.35, dEsc = 0.65, hEsc = 0.74;
    const mEscTapa = new THREE.Mesh(new THREE.BoxGeometry(wEsc, 0.03, dEsc), matMesaTapa);
    mEscTapa.position.y = hEsc - 0.015;
    grpDocente.add(mEscTapa);

    // Patas metálicas del escritorio docente
    for (const sx of [-wEsc / 2 + 0.04, wEsc / 2 - 0.04]) {
        for (const sz of [-dEsc / 2 + 0.04, dEsc / 2 - 0.04]) {
            const mPata = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, hEsc - 0.03, 10), matMetalGris);
            mPata.position.set(sx, (hEsc - 0.03) / 2, sz);
            grpDocente.add(mPata);
        }
    }
    // Faldón de modestia frontal
    const mFaldon = new THREE.Mesh(new THREE.BoxGeometry(wEsc - 0.10, 0.35, 0.018), matMesaTapa);
    mFaldon.position.set(0, hEsc - 0.22, -dEsc / 2 + 0.05);
    grpDocente.add(mFaldon);

    // Laptop docente abierta sobre el escritorio
    const mLapBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.22), matMetalGris);
    mLapBase.position.set(0, hEsc + 0.006, 0.02);
    grpDocente.add(mLapBase);

    const mLapPant = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.20, 0.01), matMonitorGris);
    mLapPant.position.set(0, hEsc + 0.10, -0.09);
    mLapPant.rotation.x = -0.25;
    grpDocente.add(mLapPant);

    grpDocente.position.set(4.55, hTarima, zCentroAula - 0.35);
    // Orientado hacia los alumnos (+X)
    grpDocente.rotation.y = Math.PI / 2;
    grpLab.add(grpDocente);

    // 2 sillas blancas sobre la tarima trapezoidal (detrás del escritorio docente, como en la foto)
    for (const zOffset of [-0.70, 0.05]) {
        const grpSillaD = new THREE.Group();
        const mAsiento = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.42), matSillaBlanca);
        mAsiento.position.y = 0.45;
        grpSillaD.add(mAsiento);
        const mResp = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.38, 0.025), matSillaBlanca);
        mResp.position.set(0, 0.68, -0.19);
        grpSillaD.add(mResp);
        for (const sx of [-0.17, 0.17]) {
            for (const sz of [-0.17, 0.17]) {
                const mP = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.44, 8), matMetalGris);
                mP.position.set(sx, 0.22, sz);
                grpSillaD.add(mP);
            }
        }
        grpSillaD.position.set(3.88, hTarima, zCentroAula + zOffset);
        grpSillaD.rotation.y = Math.PI / 2;
        grpLab.add(grpSillaD);
    }

    // -----------------------------------------------------------------
    // 2. PIZARRÓN Y PROYECTOR EN EL MEDIO DEL FRENTE (z = zCentroAula)
    // -----------------------------------------------------------------
    const wPizarron = 3.80;
    const hPizarron = 1.30;
    const mPizarron = new THREE.Mesh(
        new THREE.PlaneGeometry(wPizarron, hPizarron),
        new THREE.MeshStandardMaterial({ color: 0x1e3a29, roughness: 0.7, metalness: 0.05 })
    );
    mPizarron.position.set(xParedFrente + 0.032, 1.75, zCentroAula);
    mPizarron.rotation.y = Math.PI / 2;
    grpLab.add(mPizarron);

    // Marco de aluminio del pizarrón
    const mMarcoPiz = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, hPizarron + 0.06, wPizarron + 0.06),
        matMetalGris
    );
    mMarcoPiz.position.set(xParedFrente + 0.015, 1.75, zCentroAula);
    grpLab.add(mMarcoPiz);

    // Proyector digital colgante centrado frente al pizarrón
    const grpProyector = new THREE.Group();
    const mCano = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 10), matMetalGris);
    mCano.position.y = 3.25;
    grpProyector.add(mCano);
    const mCuerpoProy = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.26), matMesaTapa);
    mCuerpoProy.position.y = 2.92;
    grpProyector.add(mCuerpoProy);
    const mLente = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12), matMetalGris);
    mLente.rotation.z = Math.PI / 2;
    mLente.position.set(-0.16, 2.92, 0.04);
    grpProyector.add(mLente);
    grpProyector.position.set(6.20, 0, zCentroAula);
    grpLab.add(grpProyector);

    // -----------------------------------------------------------------
    // 3. LAS 7 FILAS DE MESAS Y 56 PUESTOS DE COMPUTADORAS (INSTANCED MESH)
    // Layout simétrico: 7 filas x (4 máquinas lado norte + 4 máquinas lado sur) = 56 PCs
    // -----------------------------------------------------------------
    const nFilas = 7;
    const nPCs = 56;

    // Geometrías base de cada puesto
    const geoMonitorCuerpo = new THREE.BoxGeometry(0.025, 0.30, 0.48);
    const geoMonitorPantalla = new THREE.PlaneGeometry(0.46, 0.28);
    const geoMonitorPie = new THREE.CylinderGeometry(0.08, 0.08, 0.008, 14);
    const geoMonitorCol = new THREE.CylinderGeometry(0.015, 0.015, 0.14, 10);
    const geoTeclado = new THREE.BoxGeometry(0.12, 0.012, 0.38);
    const geoMouse = new THREE.BoxGeometry(0.09, 0.015, 0.055);
    const geoGabinetePC = new THREE.BoxGeometry(0.36, 0.33, 0.16);

    // InstancedMeshes para las 56 computadoras
    const instMonCuerpo = new THREE.InstancedMesh(geoMonitorCuerpo, matMonitorGris, nPCs);
    const instMonPantalla = new THREE.InstancedMesh(geoMonitorPantalla, matPantalla, nPCs);
    const instMonPie = new THREE.InstancedMesh(geoMonitorPie, matMonitorGris, nPCs);
    const instMonCol = new THREE.InstancedMesh(geoMonitorCol, matMonitorGris, nPCs);
    const instTeclado = new THREE.InstancedMesh(geoTeclado, matMonitorGris, nPCs);
    const instMouse = new THREE.InstancedMesh(geoMouse, matMonitorGris, nPCs);
    const instGabinete = new THREE.InstancedMesh(geoGabinetePC, matMonitorGris, nPCs);

    // InstancedMeshes para las 56 sillas
    const geoAsiento = new THREE.BoxGeometry(0.38, 0.03, 0.38);
    const geoRespaldo = new THREE.BoxGeometry(0.025, 0.28, 0.36);
    const geoPataSilla = new THREE.CylinderGeometry(0.011, 0.011, 0.44, 8);
    const instAsiento = new THREE.InstancedMesh(geoAsiento, matSilla, nPCs);
    const instRespaldo = new THREE.InstancedMesh(geoRespaldo, matSilla, nPCs);
    const instPataSilla = new THREE.InstancedMesh(geoPataSilla, matMetalGris, nPCs * 4);

    // Mesas de las 7 filas:
    // Cada lado del pasillo central tiene un mesón de 3.10m (4 máquinas) pegado a la pared lateral
    const wMesa = 0.60, hMesa = 0.74;
    const pasoPuesto = dMesaLado / 4;

    const instMesaNorte = new THREE.InstancedMesh(new THREE.BoxGeometry(wMesa, 0.03, dMesaLado), matMesaTapa, nFilas);
    const instMesaSur = new THREE.InstancedMesh(new THREE.BoxGeometry(wMesa, 0.03, dMesaLado), matMesaTapa, nFilas);
    // 6 patas por cada bloque de 4 máquinas (extremos + apoyo central) = 12 patas y 6 travesaños inferiores por fila
    const geoPataMesa = new THREE.CylinderGeometry(0.018, 0.018, hMesa - 0.03, 10);
    const instPataMesa = new THREE.InstancedMesh(geoPataMesa, matMetalGris, nFilas * 12);
    const yRepisa = 0.25;
    const espRepisa = 0.022;
    const hGabPC = 0.33;
    const yTravPata = yRepisa - espRepisa / 2 - 0.012;
    const instTravesanoPata = new THREE.InstancedMesh(
        new THREE.BoxGeometry(wMesa - 0.08, 0.024, 0.024),
        matMetalGris,
        nFilas * 6
    );
    // Repisa continua de punta a punta a lo largo de cada banco (unida a la estructura de patas)
    const geoRepisaContinua = new THREE.BoxGeometry(0.39, espRepisa, dMesaLado - 0.04);
    const instRepisaNorte = new THREE.InstancedMesh(geoRepisaContinua, matMesaTapa, nFilas);
    const instRepisaSur = new THREE.InstancedMesh(geoRepisaContinua, matMesaTapa, nFilas);

    const mat4 = new THREE.Matrix4();
    const quatPantalla = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);

    let idxPC = 0;
    let idxPataSilla = 0;
    let idxPataMesa = 0;
    let idxTravMesa = 0;

    // 3 filas en el tramo Oeste y 4 filas en el tramo Este (salvando las columnas centrales x = 9.63..10.30)
    const xFilas = [6.15, 7.50, 8.85, 10.75, 12.25, 13.75, 15.25];
    const zMesaSur = zMinSur + dMesaLado / 2;

    for (let r = 0; r < nFilas; r++) {
        const xFila = xFilas[r];
        const xRepisa = xFila - 0.05;
        const zMinNorte = r < 3 ? zMinNorteOeste : zMinNorteEste;
        const zMesaNorte = zMinNorte + dMesaLado / 2;

        // 1. Mesa Lado Norte + repisa continua unida al banco (4 puestos pegados al muro Norte)
        mat4.makeTranslation(xFila, hMesa - 0.015, zMesaNorte);
        instMesaNorte.setMatrixAt(r, mat4);
        mat4.makeTranslation(xRepisa, yRepisa, zMesaNorte);
        instRepisaNorte.setMatrixAt(r, mat4);

        for (const sz of [-dMesaLado / 2 + 0.05, 0, dMesaLado / 2 - 0.05]) {
            mat4.makeTranslation(xFila, yTravPata, zMesaNorte + sz);
            instTravesanoPata.setMatrixAt(idxTravMesa++, mat4);
            for (const sx of [-wMesa / 2 + 0.04, wMesa / 2 - 0.04]) {
                mat4.makeTranslation(xFila + sx, (hMesa - 0.03) / 2, zMesaNorte + sz);
                instPataMesa.setMatrixAt(idxPataMesa++, mat4);
            }
        }

        // 2. Mesa Lado Sur + repisa continua unida al banco (4 puestos pegados al muro Sur)
        mat4.makeTranslation(xFila, hMesa - 0.015, zMesaSur);
        instMesaSur.setMatrixAt(r, mat4);
        mat4.makeTranslation(xRepisa, yRepisa, zMesaSur);
        instRepisaSur.setMatrixAt(r, mat4);

        for (const sz of [-dMesaLado / 2 + 0.05, 0, dMesaLado / 2 - 0.05]) {
            mat4.makeTranslation(xFila, yTravPata, zMesaSur + sz);
            instTravesanoPata.setMatrixAt(idxTravMesa++, mat4);
            for (const sx of [-wMesa / 2 + 0.04, wMesa / 2 - 0.04]) {
                mat4.makeTranslation(xFila + sx, (hMesa - 0.03) / 2, zMesaSur + sz);
                instPataMesa.setMatrixAt(idxPataMesa++, mat4);
            }
        }

        // Puestos de computación en esta fila (4 en lado Norte + 4 en lado Sur = 8 por fila)
        const zPuestosFila = [];
        for (let c = 0; c < 4; c++) zPuestosFila.push(zMinNorte + (c + 0.5) * pasoPuesto);
        for (let c = 0; c < 4; c++) zPuestosFila.push(zMinSur + (c + 0.5) * pasoPuesto);

        for (const zPC of zPuestosFila) {
            // Monitor: ubicado hacia el borde frontal de la mesa (hacia el oeste, -X)
            const xMon = xFila - 0.12;
            const yMonBase = hMesa;

            // Pie y columna del monitor
            mat4.makeTranslation(xMon, yMonBase + 0.004, zPC);
            instMonPie.setMatrixAt(idxPC, mat4);

            mat4.makeTranslation(xMon, yMonBase + 0.07, zPC);
            instMonCol.setMatrixAt(idxPC, mat4);

            // Pantalla (mirando hacia +X donde está sentado el alumno)
            mat4.makeTranslation(xMon, yMonBase + 0.22, zPC);
            instMonCuerpo.setMatrixAt(idxPC, mat4);

            mat4.compose(
                new THREE.Vector3(xMon + 0.014, yMonBase + 0.22, zPC),
                quatPantalla,
                new THREE.Vector3(1, 1, 1)
            );
            instMonPantalla.setMatrixAt(idxPC, mat4);

            // Teclado (frente al alumno)
            mat4.makeTranslation(xFila + 0.10, hMesa + 0.006, zPC);
            instTeclado.setMatrixAt(idxPC, mat4);

            // Mouse (a la derecha del alumno)
            mat4.makeTranslation(xFila + 0.10, hMesa + 0.008, zPC + 0.23);
            instMouse.setMatrixAt(idxPC, mat4);

            // Gabinete PC apoyado sobre la repisa continua del banco (sin tocar el piso)
            mat4.makeTranslation(xRepisa, yRepisa + espRepisa / 2 + hGabPC / 2, zPC + 0.23);
            instGabinete.setMatrixAt(idxPC, mat4);

            // Silla del alumno (mirando hacia el pizarrón al oeste -X)
            const xSilla = xFila + 0.52;
            mat4.makeTranslation(xSilla, 0.44, zPC);
            instAsiento.setMatrixAt(idxPC, mat4);

            // Respaldo (en el lado este de la silla)
            mat4.makeTranslation(xSilla + 0.18, 0.62, zPC);
            instRespaldo.setMatrixAt(idxPC, mat4);

            // 4 patas de la silla
            for (const sx of [-0.15, 0.15]) {
                for (const sz of [-0.15, 0.15]) {
                    mat4.makeTranslation(xSilla + sx, 0.22, zPC + sz);
                    instPataSilla.setMatrixAt(idxPataSilla++, mat4);
                }
            }

            idxPC++;
        }
    }

    // Activación y adición de las mallas instanciadas (sin proyectar sombras solares en piezas chicas interiores)
    instMesaNorte.receiveShadow = true;
    instMesaSur.receiveShadow = true;
    [
        instMesaNorte, instMesaSur, instPataMesa, instTravesanoPata,
        instRepisaNorte, instRepisaSur,
        instMonCuerpo, instMonPantalla, instMonPie, instMonCol,
        instTeclado, instMouse, instGabinete,
        instAsiento, instRespaldo, instPataSilla
    ].forEach(mesh => {
        grpLab.add(mesh);
    });
    grpLab.traverse(o => { if (o.isMesh || o.isInstancedMesh) o.raycast = () => {}; });

    grupo.add(grpLab);
    return grpLab;
}

// ---------------------------------------------------------------------
// CONSTRUCTOR DE MOBILIARIO DE AULAS 912/922/932 Y 913/923/933
// - Tanto en las 9n2 (lado 'este') como en las 9n3 (lado 'oeste') — 21 PCs c/u:
//   · Mesones pegados a ambas paredes laterales (Norte ventana y Sur pasillo) con repisa continua inferior
//   · 3 filas lado ventana (4 + 4 + 4 = 12 PCs alineadas, sin PC desfasada adelante)
//   · 3 filas lado puerta (3 + 3 + 3 = 9 PCs pegadas al muro Sur, desplazando la 1ª fila
//     más allá de la mocheta y barrido de la puerta doble para que no golpee al abrir)
// ---------------------------------------------------------------------

export function construirLaboratorio20({ piso, lado, grupo, pxAMundo }) {
    const esEste = lado === 'este';
    const dir = esEste ? 1 : -1;
    const es3p = piso === '3p';
    const pasoPC = 0.74;

    const pxFrente = esEste ? 926 : (es3p ? 526 : 540);
    const pyNorte = es3p ? 82 : 76;
    const pySur = esEste
        ? (es3p ? 478 : (piso === '2p' ? 472 : 470))
        : (es3p ? 486 : (piso === '2p' ? 482 : 480));

    const xParedFrente = pxAMundo
        ? pxAMundo(piso, pxFrente, 0).x
        : (esEste ? 3.175 : (es3p ? -3.842 : -3.596));
    const zParedNorte = pxAMundo
        ? pxAMundo(piso, 0, pyNorte).z
        : (es3p ? -3.825 : -3.930);
    const zParedSur = pxAMundo
        ? pxAMundo(piso, 0, pySur).z
        : (esEste
            ? (es3p ? 3.123 : (piso === '2p' ? 3.018 : 2.982))
            : (es3p ? 3.263 : (piso === '2p' ? 3.193 : 3.158)));

    const zBordeVent = zParedNorte + 0.008 + 4 * pasoPC;
    const zBordePuer = zParedSur - 0.008 - 3 * pasoPC;
    const zPasillo = (zBordeVent + zBordePuer) / 2;

    const grpLab = new THREE.Group();
    grpLab.name = `mobiliario_lab20_${lado}_${piso}`;

    const matMesaBlanca = new THREE.MeshStandardMaterial({
        color: 0xf4f5f7,
        roughness: 0.34,
        metalness: 0.05
    });
    const matMetalCano = new THREE.MeshStandardMaterial({
        color: 0x3b4252,
        roughness: 0.45,
        metalness: 0.75
    });
    const matMonitorNegro = new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.48,
        metalness: 0.3
    });
    const texPantalla = crearTexturaPantallaPC();
    const matPantalla = new THREE.MeshBasicMaterial({ map: texPantalla });
    const matSillaCrema = new THREE.MeshStandardMaterial({
        color: 0xf1EFEA,
        roughness: 0.38,
        metalness: 0.08
    });

    // 1. PIZARRÓN BLANCO ACRÍLICO CON MARCO DE ALUMINIO SOBRE PARED FRONTAL INTERNA
    const wPiz = 2.85, hPiz = 1.22;
    const mPizarron = new THREE.Mesh(
        new THREE.PlaneGeometry(wPiz, hPiz),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.05 })
    );
    mPizarron.position.set(xParedFrente + dir * 0.027, 1.72, zPasillo);
    mPizarron.rotation.y = esEste ? Math.PI / 2 : -Math.PI / 2;
    grpLab.add(mPizarron);

    const mMarcoPiz = new THREE.Mesh(
        new THREE.BoxGeometry(0.025, hPiz + 0.06, wPiz + 0.06),
        matMetalCano
    );
    mMarcoPiz.position.set(xParedFrente + dir * 0.013, 1.72, zPasillo);
    grpLab.add(mMarcoPiz);

    const hMesa = 0.74;
    const wMesa = 0.62;

    // 2. DEFINICIÓN DE LAS 3 FILAS Y MESONES INSTANCIADOS
    const filasConfig = (!esEste && es3p)
        ? [
            { xOffset: 2.20, nVentana: 4, nPuerta: 3 },
            { xOffset: 3.72, nVentana: 4, nPuerta: 3 },
            { xOffset: 5.24, nVentana: 4, nPuerta: 3 }
        ]
        : [
            { xOffset: 2.20, nVentana: 4, nPuerta: 3 },
            { xOffset: 3.80, nVentana: 4, nPuerta: 3 },
            { xOffset: 5.40, nVentana: 4, nPuerta: 3 }
        ];

    const puestos = [];
    const mesones = [];
    const patasMesaPos = [];
    const travMesaPos = [];

    const registrarMeson = (xCentro, zCentro, largoZ) => {
        mesones.push({ xCentro, zCentro, largoZ });
        const zPatas = largoZ > 2.2
            ? [-largoZ / 2 + 0.05, 0, largoZ / 2 - 0.05]
            : [-largoZ / 2 + 0.05, largoZ / 2 - 0.05];
        for (const sz of zPatas) {
            travMesaPos.push({ x: xCentro, z: zCentro + sz });
            for (const sx of [-wMesa / 2 + 0.04, wMesa / 2 - 0.04]) {
                patasMesaPos.push({ x: xCentro + sx, z: zCentro + sz });
            }
        }
    };

    for (const fila of filasConfig) {
        const xFila = xParedFrente + dir * fila.xOffset;

        const largoVent = fila.nVentana * pasoPC;
        const zMinVent = zParedNorte + 0.008;
        const zCentroVent = zMinVent + largoVent / 2;
        registrarMeson(xFila, zCentroVent, largoVent);
        for (let c = 0; c < fila.nVentana; c++) {
            const zPC = zMinVent + (c + 0.5) * pasoPC;
            puestos.push({ x: xFila, z: zPC, esDocente: false });
        }

        const largoPuer = fila.nPuerta * pasoPC;
        const zMinPuer = zParedSur - 0.008 - largoPuer;
        const zCentroPuer = zMinPuer + largoPuer / 2;
        registrarMeson(xFila, zCentroPuer, largoPuer);
        for (let c = 0; c < fila.nPuerta; c++) {
            const zPC = zMinPuer + (c + 0.5) * pasoPC;
            puestos.push({ x: xFila, z: zPC, esDocente: false });
        }
    }

    // Mesones, repisas continuas inferiores, patas y travesaños como InstancedMesh
    const yRepisa = 0.25;
    const espRepisa = 0.022;
    const hGab = 0.32;
    const yTravPata = yRepisa - espRepisa / 2 - 0.011;
    const geoCuboUnit = new THREE.BoxGeometry(1, 1, 1);
    const instTapas = new THREE.InstancedMesh(geoCuboUnit, matMesaBlanca, mesones.length);
    const instFaldones = new THREE.InstancedMesh(geoCuboUnit, matMesaBlanca, mesones.length);
    const instRepisas = new THREE.InstancedMesh(geoCuboUnit, matMesaBlanca, mesones.length);
    const instPatasMesa = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.017, 0.017, hMesa - 0.03, 8),
        matMetalCano,
        patasMesaPos.length
    );
    const instTravMesa = new THREE.InstancedMesh(
        new THREE.BoxGeometry(wMesa - 0.08, 0.022, 0.022),
        matMetalCano,
        travMesaPos.length
    );
    instTapas.receiveShadow = true;

    const mat4 = new THREE.Matrix4();
    const qId = new THREE.Quaternion();
    mesones.forEach((ms, i) => {
        mat4.compose(
            new THREE.Vector3(ms.xCentro, hMesa - 0.015, ms.zCentro),
            qId,
            new THREE.Vector3(wMesa, 0.03, ms.largoZ)
        );
        instTapas.setMatrixAt(i, mat4);

        mat4.compose(
            new THREE.Vector3(ms.xCentro - dir * (wMesa / 2 - 0.03), hMesa - 0.21, ms.zCentro),
            qId,
            new THREE.Vector3(0.018, 0.36, ms.largoZ - 0.04)
        );
        instFaldones.setMatrixAt(i, mat4);

        // Repisa continua inferior de punta a punta a lo largo del banco, apoyada sobre los travesaños de las patas
        mat4.compose(
            new THREE.Vector3(ms.xCentro - dir * 0.05, yRepisa, ms.zCentro),
            qId,
            new THREE.Vector3(0.38, espRepisa, ms.largoZ - 0.04)
        );
        instRepisas.setMatrixAt(i, mat4);
    });
    patasMesaPos.forEach((pt, i) => {
        mat4.makeTranslation(pt.x, (hMesa - 0.03) / 2, pt.z);
        instPatasMesa.setMatrixAt(i, mat4);
    });
    travMesaPos.forEach((tr, i) => {
        mat4.makeTranslation(tr.x, yTravPata, tr.z);
        instTravMesa.setMatrixAt(i, mat4);
    });
    grpLab.add(instTapas, instFaldones, instRepisas, instPatasMesa, instTravMesa);

    // 3. INSTANCED MESHES PARA LAS COMPUTADORAS (SOBRE LA REPISA CONTINUA) Y SILLAS BLANCAS DE CAÑO
    const nPCs = puestos.length;
    const geoMonitorCuerpo = new THREE.BoxGeometry(0.026, 0.30, 0.48);
    const geoMonitorPantalla = new THREE.PlaneGeometry(0.46, 0.28);
    const geoMonitorPie = new THREE.CylinderGeometry(0.085, 0.085, 0.008, 12);
    const geoMonitorCol = new THREE.CylinderGeometry(0.016, 0.016, 0.14, 8);
    const geoTeclado = new THREE.BoxGeometry(0.12, 0.012, 0.38);
    const geoMouse = new THREE.BoxGeometry(0.09, 0.015, 0.055);
    const geoGabinete = new THREE.BoxGeometry(0.35, 0.32, 0.15);

    const instMonCuerpo = new THREE.InstancedMesh(geoMonitorCuerpo, matMonitorNegro, nPCs);
    const instMonPantalla = new THREE.InstancedMesh(geoMonitorPantalla, matPantalla, nPCs);
    const instMonPie = new THREE.InstancedMesh(geoMonitorPie, matMonitorNegro, nPCs);
    const instMonCol = new THREE.InstancedMesh(geoMonitorCol, matMonitorNegro, nPCs);
    const instTeclado = new THREE.InstancedMesh(geoTeclado, matMonitorNegro, nPCs);
    const instMouse = new THREE.InstancedMesh(geoMouse, matMonitorNegro, nPCs);
    const instGabinete = new THREE.InstancedMesh(geoGabinete, matMonitorNegro, nPCs);

    const nSillas = nPCs;
    const geoAsiento = new THREE.BoxGeometry(0.40, 0.032, 0.40);
    const geoRespaldo = new THREE.BoxGeometry(0.026, 0.30, 0.38);
    const geoPataSilla = new THREE.CylinderGeometry(0.012, 0.012, 0.44, 8);
    const instAsiento = new THREE.InstancedMesh(geoAsiento, matSillaCrema, nSillas);
    const instRespaldo = new THREE.InstancedMesh(geoRespaldo, matSillaCrema, nSillas);
    const instPataSilla = new THREE.InstancedMesh(geoPataSilla, matMetalCano, nSillas * 4);

    const quatPantalla = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        esEste ? Math.PI / 2 : -Math.PI / 2
    );

    let idxPataSilla = 0;
    const colocarSilla = (idxS, xS, zS, dirResp) => {
        mat4.makeTranslation(xS, 0.44, zS);
        instAsiento.setMatrixAt(idxS, mat4);
        mat4.makeTranslation(xS + dirResp * 0.18, 0.64, zS);
        instRespaldo.setMatrixAt(idxS, mat4);
        for (const sx of [-0.16, 0.16]) {
            for (const sz of [-0.16, 0.16]) {
                mat4.makeTranslation(xS + sx, 0.22, zS + sz);
                instPataSilla.setMatrixAt(idxPataSilla++, mat4);
            }
        }
    };

    puestos.forEach((p, idx) => {
        const xMon = p.x - dir * 0.12;
        mat4.makeTranslation(xMon, hMesa + 0.004, p.z);
        instMonPie.setMatrixAt(idx, mat4);

        mat4.makeTranslation(xMon, hMesa + 0.07, p.z);
        instMonCol.setMatrixAt(idx, mat4);

        mat4.makeTranslation(xMon, hMesa + 0.22, p.z);
        instMonCuerpo.setMatrixAt(idx, mat4);

        mat4.compose(
            new THREE.Vector3(xMon + dir * 0.015, hMesa + 0.22, p.z),
            quatPantalla,
            new THREE.Vector3(1, 1, 1)
        );
        instMonPantalla.setMatrixAt(idx, mat4);

        mat4.makeTranslation(p.x + dir * 0.10, hMesa + 0.006, p.z);
        instTeclado.setMatrixAt(idx, mat4);

        mat4.makeTranslation(p.x + dir * 0.10, hMesa + 0.008, p.z + 0.22);
        instMouse.setMatrixAt(idx, mat4);

        // Gabinete apoyado sobre la repisa continua del banco (sin apoyar en el piso)
        mat4.makeTranslation(p.x - dir * 0.05, yRepisa + espRepisa / 2 + hGab / 2, p.z + 0.22);
        instGabinete.setMatrixAt(idx, mat4);

        colocarSilla(idx, p.x + dir * 0.48, p.z, dir);
    });

    [
        instMonCuerpo, instMonPantalla, instMonPie, instMonCol,
        instTeclado, instMouse, instGabinete,
        instAsiento, instRespaldo, instPataSilla
    ].forEach(m => {
        grpLab.add(m);
    });

    grpLab.traverse(o => { if (o.isMesh || o.isInstancedMesh) o.raycast = () => {}; });
    grupo.add(grpLab);
    return grpLab;
}

// ---------------------------------------------------------------------
// CONSTRUCTOR DE MOBILIARIO DE AULAS 914, 924 Y 934 (ALA SUR-OESTE — 28 PCs)
// Relevado de cámara real de Aula 934:
// - Frente sobre tabique Este (+X): pizarrón blanco acrílico con portaborrador y proyector colgante negro
// - Cartel colgante acrílico LED verde "SALIDA" frente a la puerta doble Noreste
// - Lado Sur / Ventana (+Z): 4 filas × 4 PCs = 16 PCs pegadas a la pared Sur con repisa continua inferior
// - Lado Norte / Puerta (-Z): 3 filas × 4 PCs = 12 PCs (en filas 2, 3 y 4) pegadas a la pared Norte,
//   dejando libre el rincón Noreste de apertura de la puerta doble
// - Escritorio docente blanco adosado delante de los 2 puestos del pasillo de la 1ª fila Norte (con zapatilla,
//   notebook y silla mirando a la clase), dejando 75 cm libres para el ingreso desde la puerta doble
// ---------------------------------------------------------------------

export function construirLaboratorio28({ piso, grupo, pxAMundo, altoPiso = 3.65 }) {
    const es3p = piso === '3p';
    const pasoPC = 0.76;
    const hMesa = 0.74;
    const wMesa = 0.62;

    const pyNorte = es3p ? 602 : (piso === '2p' ? 596 : 594);
    const pySur = es3p ? 1078 : 1072;

    const xParedFrente = pxAMundo ? pxAMundo(piso, 550, 0).x : -3.421;
    const zParedNorte = pxAMundo ? pxAMundo(piso, 0, pyNorte).z : (es3p ? 5.298 : (piso === '2p' ? 5.193 : 5.158));
    const zParedSur = pxAMundo ? pxAMundo(piso, 0, pySur).z : (es3p ? 13.649 : 13.544);

    const largo4 = 4 * pasoPC; // 3.04 m
    const zMinNorte = zParedNorte + 0.008;
    const zMaxNorte = zMinNorte + largo4;
    const zMaxSur = zParedSur - 0.008;
    const zMinSur = zMaxSur - largo4;
    const zPasillo = (zMaxNorte + zMinSur) / 2;

    const grpLab = new THREE.Group();
    grpLab.name = `mobiliario_lab28_${piso}`;

    const matMesaBlanca = new THREE.MeshStandardMaterial({
        color: 0xf4f5f7,
        roughness: 0.34,
        metalness: 0.05
    });
    const matMetalCano = new THREE.MeshStandardMaterial({
        color: 0x3b4252,
        roughness: 0.45,
        metalness: 0.75
    });
    const matAluminioClaro = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.32,
        metalness: 0.78
    });
    const matMonitorNegro = new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.48,
        metalness: 0.3
    });
    const texPantalla = crearTexturaPantallaPC();
    const matPantalla = new THREE.MeshBasicMaterial({ map: texPantalla });
    const matSillaCrema = new THREE.MeshStandardMaterial({
        color: 0xf1EFEA,
        roughness: 0.38,
        metalness: 0.08
    });

    // 1. PIZARRÓN BLANCO ACRÍLICO CON MARCO Y PORTABORRADOR SOBRE PARED ESTE (+X)
    const wPiz = 3.10, hPiz = 1.24;
    const mPizarron = new THREE.Mesh(
        new THREE.PlaneGeometry(wPiz, hPiz),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.05 })
    );
    mPizarron.position.set(xParedFrente - 0.027, 1.72, zPasillo);
    mPizarron.rotation.y = -Math.PI / 2;
    grpLab.add(mPizarron);

    const mMarcoPiz = new THREE.Mesh(
        new THREE.BoxGeometry(0.025, hPiz + 0.06, wPiz + 0.06),
        matMetalCano
    );
    mMarcoPiz.position.set(xParedFrente - 0.013, 1.72, zPasillo);
    grpLab.add(mMarcoPiz);

    const mPortaborrador = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.022, wPiz * 0.75),
        matAluminioClaro
    );
    mPortaborrador.position.set(xParedFrente - 0.045, 1.72 - hPiz / 2 - 0.015, zPasillo);
    grpLab.add(mPortaborrador);

    // 2. PROYECTOR DIGITAL NEGRO COLGANTE EN EL EJE DEL PASILLO APUNTANDO AL ESTE (+X)
    const grpProyector = new THREE.Group();
    const hSoporteProy = 0.52;
    const mCanoProy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, hSoporteProy, 10),
        matMonitorNegro
    );
    mCanoProy.position.y = altoPiso - hSoporteProy / 2;
    grpProyector.add(mCanoProy);

    const yCuerpoProy = altoPiso - hSoporteProy - 0.05;
    const mCuerpoProy = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.10, 0.26),
        matMonitorNegro
    );
    mCuerpoProy.position.y = yCuerpoProy;
    grpProyector.add(mCuerpoProy);

    const mLenteProy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.022, 12),
        matAluminioClaro
    );
    mLenteProy.rotation.z = Math.PI / 2;
    mLenteProy.position.set(0.165, yCuerpoProy, -0.04);
    grpProyector.add(mLenteProy);

    grpProyector.position.set(xParedFrente - 3.35, 0, zPasillo);
    grpLab.add(grpProyector);

    // 3. CARTEL COLGANTE ACRÍLICO LED VERDE "SALIDA" FRENTE A PUERTA NORESTE
    const grpSalida = new THREE.Group();
    const wSal = 0.44, hSal = 0.22;
    const yBarraSal = altoPiso - 0.42;
    for (const sx of [-wSal * 0.36, wSal * 0.36]) {
        const mTensor = new THREE.Mesh(
            new THREE.CylinderGeometry(0.004, 0.004, 0.42, 6),
            matAluminioClaro
        );
        mTensor.position.set(sx, altoPiso - 0.21, 0);
        grpSalida.add(mTensor);
    }
    const mCabezalSal = new THREE.Mesh(
        new THREE.BoxGeometry(wSal + 0.02, 0.032, 0.026),
        matAluminioClaro
    );
    mCabezalSal.position.y = yBarraSal;
    grpSalida.add(mCabezalSal);

    const geoPlacaSal = new THREE.PlaneGeometry(wSal, hSal);
    const matSalFrente = new THREE.MeshBasicMaterial({
        map: crearTexturaSalidaAcrilico(false),
        transparent: true,
        depthWrite: false
    });
    const matSalDorso = new THREE.MeshBasicMaterial({
        map: crearTexturaSalidaAcrilico(true),
        transparent: true,
        depthWrite: false
    });
    const mSalFrente = new THREE.Mesh(geoPlacaSal, matSalFrente);
    mSalFrente.position.set(0, yBarraSal - 0.016 - hSal / 2, 0.003);
    grpSalida.add(mSalFrente);

    const mSalDorso = new THREE.Mesh(geoPlacaSal, matSalDorso);
    mSalDorso.position.set(0, yBarraSal - 0.016 - hSal / 2, -0.003);
    mSalDorso.rotation.y = Math.PI;
    grpSalida.add(mSalDorso);

    grpSalida.position.set(xParedFrente - 1.75, 0, zParedNorte + 1.05);
    grpLab.add(grpSalida);

    // 4. MESONES DE ALUMNOS (4 FILAS SUR + 3 FILAS NORTE) Y ESCRITORIO DOCENTE ADOSADO
    const xOffsets = [1.22, 2.62, 4.02, 5.42];
    const puestos = [];
    const mesones = [];
    const patasMesaPos = [];
    const travMesaPos = [];

    const registrarMeson = (xCentro, zCentro, largoZ, anchoX = wMesa, conRepisa = true) => {
        mesones.push({ xCentro, zCentro, largoZ, anchoX, conRepisa });
        const zPatas = largoZ > 2.2
            ? [-largoZ / 2 + 0.05, 0, largoZ / 2 - 0.05]
            : [-largoZ / 2 + 0.05, largoZ / 2 - 0.05];
        for (const sz of zPatas) {
            if (conRepisa) travMesaPos.push({ x: xCentro, z: zCentro + sz, anchoX });
            for (const sx of [-anchoX / 2 + 0.04, anchoX / 2 - 0.04]) {
                patasMesaPos.push({ x: xCentro + sx, z: zCentro + sz });
            }
        }
    };

    xOffsets.forEach((off, idxFila) => {
        const xFila = xParedFrente - off;

        // Lado Sur (Ventana): presente en las 4 filas (4 + 4 + 4 + 4 = 16 PCs)
        const zCentroSur = zMinSur + largo4 / 2;
        registrarMeson(xFila, zCentroSur, largo4, wMesa, true);
        for (let c = 0; c < 4; c++) {
            puestos.push({ x: xFila, z: zMinSur + (c + 0.5) * pasoPC });
        }

        // Lado Norte (Puerta): presente en filas 2, 3 y 4 (4 + 4 + 4 = 12 PCs)
        if (idxFila >= 1) {
            const zCentroNorte = zMinNorte + largo4 / 2;
            registrarMeson(xFila, zCentroNorte, largo4, wMesa, true);
            for (let c = 0; c < 4; c++) {
                puestos.push({ x: xFila, z: zMinNorte + (c + 0.5) * pasoPC });
            }
        }
    });

    // Escritorio docente adosado al frente Este de los 2 puestos del pasillo de la Fila 2 Norte
    const xFila2 = xParedFrente - xOffsets[1];
    const wDocX = 0.70;
    const largoDocZ = 2 * pasoPC; // 1.52 m
    const xDocCentro = (xFila2 + wMesa / 2) + wDocX / 2;
    const zDocCentro = zMinNorte + 3 * pasoPC; // abarca puestos 3 y 4 (lado pasillo central)
    registrarMeson(xDocCentro, zDocCentro, largoDocZ, wDocX, false);

    // Zapatilla eléctrica blanca y adaptador sobre el escritorio docente (como en cámara de Aula 934)
    const mZapatilla = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.024, 0.30),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
    );
    mZapatilla.position.set(xDocCentro + wDocX / 2 - 0.14, hMesa + 0.012, zDocCentro - largoDocZ / 2 + 0.24);
    mZapatilla.rotation.y = 0.28;
    grpLab.add(mZapatilla);

    const mCargador = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.028, 0.12),
        matMonitorNegro
    );
    mCargador.position.set(xDocCentro - 0.05, hMesa + 0.014, zDocCentro + 0.08);
    mCargador.rotation.y = -0.18;
    grpLab.add(mCargador);

    // InstancedMesh de tapas, faldones, repisas continuas, patas y travesaños
    const yRepisa = 0.25;
    const espRepisa = 0.022;
    const hGab = 0.32;
    const yTravPata = yRepisa - espRepisa / 2 - 0.011;
    const geoCuboUnit = new THREE.BoxGeometry(1, 1, 1);

    const mesonesConRepisa = mesones.filter(ms => ms.conRepisa);
    const instTapas = new THREE.InstancedMesh(geoCuboUnit, matMesaBlanca, mesones.length);
    const instFaldones = new THREE.InstancedMesh(geoCuboUnit, matMesaBlanca, mesones.length);
    const instRepisas = new THREE.InstancedMesh(geoCuboUnit, matMesaBlanca, mesonesConRepisa.length);
    const instPatasMesa = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.017, 0.017, hMesa - 0.03, 8),
        matMetalCano,
        patasMesaPos.length
    );
    const instTravMesa = new THREE.InstancedMesh(
        new THREE.BoxGeometry(wMesa - 0.08, 0.022, 0.022),
        matMetalCano,
        travMesaPos.length
    );
    instTapas.receiveShadow = true;

    const mat4 = new THREE.Matrix4();
    const qId = new THREE.Quaternion();
    let idxRep = 0;
    mesones.forEach((ms, i) => {
        mat4.compose(
            new THREE.Vector3(ms.xCentro, hMesa - 0.015, ms.zCentro),
            qId,
            new THREE.Vector3(ms.anchoX, 0.03, ms.largoZ)
        );
        instTapas.setMatrixAt(i, mat4);

        mat4.compose(
            new THREE.Vector3(ms.xCentro + (ms.anchoX / 2 - 0.03), hMesa - 0.21, ms.zCentro),
            qId,
            new THREE.Vector3(0.018, 0.36, ms.largoZ - 0.04)
        );
        instFaldones.setMatrixAt(i, mat4);

        if (ms.conRepisa) {
            mat4.compose(
                new THREE.Vector3(ms.xCentro + 0.05, yRepisa, ms.zCentro),
                qId,
                new THREE.Vector3(0.38, espRepisa, ms.largoZ - 0.04)
            );
            instRepisas.setMatrixAt(idxRep++, mat4);
        }
    });
    patasMesaPos.forEach((pt, i) => {
        mat4.makeTranslation(pt.x, (hMesa - 0.03) / 2, pt.z);
        instPatasMesa.setMatrixAt(i, mat4);
    });
    travMesaPos.forEach((tr, i) => {
        mat4.makeTranslation(tr.x, yTravPata, tr.z);
        instTravMesa.setMatrixAt(i, mat4);
    });
    grpLab.add(instTapas, instFaldones, instRepisas, instPatasMesa, instTravMesa);

    // 5. INSTANCED MESHES PARA LAS 28 COMPUTADORAS Y LAS SILLAS DE CAÑO CREMA
    const nPCs = puestos.length; // 28 PCs
    const geoMonitorCuerpo = new THREE.BoxGeometry(0.026, 0.30, 0.48);
    const geoMonitorPantalla = new THREE.PlaneGeometry(0.46, 0.28);
    const geoMonitorPie = new THREE.CylinderGeometry(0.085, 0.085, 0.008, 12);
    const geoMonitorCol = new THREE.CylinderGeometry(0.016, 0.016, 0.14, 8);
    const geoTeclado = new THREE.BoxGeometry(0.12, 0.012, 0.38);
    const geoMouse = new THREE.BoxGeometry(0.09, 0.015, 0.055);
    const geoGabinete = new THREE.BoxGeometry(0.35, 0.32, 0.15);

    const instMonCuerpo = new THREE.InstancedMesh(geoMonitorCuerpo, matMonitorNegro, nPCs);
    const instMonPantalla = new THREE.InstancedMesh(geoMonitorPantalla, matPantalla, nPCs);
    const instMonPie = new THREE.InstancedMesh(geoMonitorPie, matMonitorNegro, nPCs);
    const instMonCol = new THREE.InstancedMesh(geoMonitorCol, matMonitorNegro, nPCs);
    const instTeclado = new THREE.InstancedMesh(geoTeclado, matMonitorNegro, nPCs);
    const instMouse = new THREE.InstancedMesh(geoMouse, matMonitorNegro, nPCs);
    const instGabinete = new THREE.InstancedMesh(geoGabinete, matMonitorNegro, nPCs);

    // 28 sillas de alumnos + 2 sillas en el escritorio docente (frente Este mirando al Oeste y lateral pasillo)
    const nSillas = nPCs + 2;
    const geoAsiento = new THREE.BoxGeometry(0.40, 0.032, 0.40);
    const geoRespaldo = new THREE.BoxGeometry(0.026, 0.30, 0.38);
    const geoPataSilla = new THREE.CylinderGeometry(0.012, 0.012, 0.44, 8);
    const instAsiento = new THREE.InstancedMesh(geoAsiento, matSillaCrema, nSillas);
    const instRespaldo = new THREE.InstancedMesh(geoRespaldo, matSillaCrema, nSillas);
    const instPataSilla = new THREE.InstancedMesh(geoPataSilla, matMetalCano, nSillas * 4);

    const quatPantalla = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);

    let idxPataSilla = 0;
    const colocarSilla = (idxS, xS, zS, dirRespX) => {
        mat4.makeTranslation(xS, 0.44, zS);
        instAsiento.setMatrixAt(idxS, mat4);
        mat4.makeTranslation(xS + dirRespX * 0.18, 0.64, zS);
        instRespaldo.setMatrixAt(idxS, mat4);
        for (const sx of [-0.16, 0.16]) {
            for (const sz of [-0.16, 0.16]) {
                mat4.makeTranslation(xS + sx, 0.22, zS + sz);
                instPataSilla.setMatrixAt(idxPataSilla++, mat4);
            }
        }
    };

    puestos.forEach((p, idx) => {
        const xMon = p.x + 0.12;
        mat4.makeTranslation(xMon, hMesa + 0.004, p.z);
        instMonPie.setMatrixAt(idx, mat4);

        mat4.makeTranslation(xMon, hMesa + 0.07, p.z);
        instMonCol.setMatrixAt(idx, mat4);

        mat4.makeTranslation(xMon, hMesa + 0.22, p.z);
        instMonCuerpo.setMatrixAt(idx, mat4);

        mat4.compose(
            new THREE.Vector3(xMon - 0.015, hMesa + 0.22, p.z),
            quatPantalla,
            new THREE.Vector3(1, 1, 1)
        );
        instMonPantalla.setMatrixAt(idx, mat4);

        mat4.makeTranslation(p.x - 0.10, hMesa + 0.006, p.z);
        instTeclado.setMatrixAt(idx, mat4);

        mat4.makeTranslation(p.x - 0.10, hMesa + 0.008, p.z + 0.22);
        instMouse.setMatrixAt(idx, mat4);

        // Gabinete apoyado sobre la repisa continua del banco (ninguna PC en el piso)
        mat4.makeTranslation(p.x + 0.05, yRepisa + espRepisa / 2 + hGab / 2, p.z + 0.22);
        instGabinete.setMatrixAt(idx, mat4);

        // Silla de alumno del lado Oeste (-X) mirando al frente Este (+X)
        colocarSilla(idx, p.x - 0.48, p.z, -1);
    });

    // 2 sillas en el escritorio docente (orientadas hacia la clase, respaldo al Este +X)
    colocarSilla(nPCs, xDocCentro + wDocX / 2 + 0.26, zDocCentro - 0.34, 1);
    colocarSilla(nPCs + 1, xDocCentro + wDocX / 2 + 0.26, zDocCentro + 0.34, 1);

    [
        instMonCuerpo, instMonPantalla, instMonPie, instMonCol,
        instTeclado, instMouse, instGabinete,
        instAsiento, instRespaldo, instPataSilla
    ].forEach(m => {
        grpLab.add(m);
    });

    grpLab.traverse(o => { if (o.isMesh || o.isInstancedMesh) o.raycast = () => {}; });
    grupo.add(grpLab);
    return grpLab;
}

// ---------------------------------------------------------------------
// CONSTRUCTOR GLOBAL DE MOBILIARIO DEL EDIFICIO
// Construye el mobiliario en los 12 laboratorios de informática:
// - Aulas 910, 920 y 930 (56 máquinas con tarima trapezoidal central, ala Sureste)
// - Aulas 912, 922 y 932 (21 máquinas pegadas a pared, ala Noreste)
// - Aulas 913, 923 y 933 (21 máquinas pegadas a pared, ala Noroeste)
// - Aulas 914, 924 y 934 (28 máquinas pegadas a pared + escritorio docente, ala Suroeste)
// ---------------------------------------------------------------------

export function construirMobiliarioEdificio({ grupos, pxAMundo, PISOS }) {
    for (const clave of ['1p', '2p', '3p']) {
        if (grupos[clave]) {
            const altoPiso = PISOS && PISOS[clave] ? PISOS[clave].alto : 3.65;
            construirLaboratorio56({
                piso: clave,
                grupo: grupos[clave],
                pxAMundo
            });
            construirLaboratorio20({
                piso: clave,
                lado: 'este',
                grupo: grupos[clave],
                pxAMundo
            });
            construirLaboratorio20({
                piso: clave,
                lado: 'oeste',
                grupo: grupos[clave],
                pxAMundo
            });
            construirLaboratorio28({
                piso: clave,
                grupo: grupos[clave],
                pxAMundo,
                altoPiso
            });
        }
    }
}
